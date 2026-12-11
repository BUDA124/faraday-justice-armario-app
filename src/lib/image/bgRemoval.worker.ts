import type * as OrtNamespace from "onnxruntime-web";
import type { BgRemovalProgress } from "./bgRemoval";
import { U2NET_SIZE, refineU2NetMask, rgbaToU2NetCHW } from "./u2netMask";

type WorkerRequest =
  | { type: "warmup" }
  | {
      type: "cutout";
      id: number;
      blob: Blob;
    };

type WorkerResponse =
  | {
      type: "progress";
      id: number;
      progress: BgRemovalProgress;
    }
  | {
      type: "result";
      id: number;
      blob: Blob;
    }
  | {
      type: "error";
      id: number;
      message: string;
    };

type OrtModule = typeof OrtNamespace;

const workerScope = self as unknown as {
  location: Location;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse) => void;
};

const MODEL_EXPECTED_BYTES = 4_574_861;

let ortModulePromise: Promise<OrtModule> | null = null;
let sessionPromise: Promise<OrtNamespace.InferenceSession> | null = null;
let jobQueue: Promise<void> = Promise.resolve();

async function getOrt(): Promise<OrtModule> {
  if (!ortModulePromise) {
    ortModulePromise = import("onnxruntime-web/wasm").then((mod) => {
      const resolved = (
        "InferenceSession" in mod
          ? mod
          : (mod as { default: OrtModule }).default
      ) as OrtModule;
      resolved.env.wasm.numThreads = 1;
      resolved.env.wasm.proxy = false;
      resolved.env.wasm.wasmPaths = `${workerScope.location.origin}/ort/`;
      return resolved;
    });
  }
  return ortModulePromise;
}

async function fetchModelBytes(
  onProgress?: (percent: number) => void
): Promise<Uint8Array> {
  const response = await fetch(
    `${workerScope.location.origin}/models/u2netp.onnx`
  );
  if (!response.ok) {
    throw new Error(`No se pudo cargar el modelo local (${response.status}).`);
  }

  const totalHeader = Number(response.headers.get("content-length") || 0);
  const total = totalHeader > 0 ? totalHeader : MODEL_EXPECTED_BYTES;

  if (!response.body) {
    const buf = new Uint8Array(await response.arrayBuffer());
    onProgress?.(100);
    return buf;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.byteLength;
      const pct = Math.min(99, Math.round((received / total) * 100));
      onProgress?.(pct);
    }
  }

  const merged = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  onProgress?.(100);
  return merged;
}

async function ensureSession(
  jobId?: number
): Promise<{ ort: OrtModule; session: OrtNamespace.InferenceSession }> {
  const ort = await getOrt();
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const modelBytes = await fetchModelBytes((pct) => {
        if (jobId !== undefined) {
          workerScope.postMessage({
            type: "progress",
            id: jobId,
            progress: {
              phase: "downloading",
              percent: Math.max(5, Math.round(pct * 0.55)),
              label: "Cargando motor ligero (4.5 MB, solo 1.ª vez)…",
            },
          });
        }
      });

      if (jobId !== undefined) {
        workerScope.postMessage({
          type: "progress",
          id: jobId,
          progress: {
            phase: "processing",
            percent: 60,
            label: "Inicializando motor IA…",
          },
        });
      }

      return ort.InferenceSession.create(modelBytes, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
      });
    })().catch((err) => {
      sessionPromise = null;
      throw err;
    });
  }

  const session = await sessionPromise;
  return { ort, session };
}

async function processCutout(id: number, blob: Blob): Promise<void> {
  workerScope.postMessage({
    type: "progress",
    id,
    progress: {
      phase: sessionPromise ? "processing" : "downloading",
      percent: sessionPromise ? 25 : 8,
      label: sessionPromise
        ? "Recortando fondo de la prenda…"
        : "Preparando motor ligero…",
    },
  });

  const { ort, session } = await ensureSession(id);
  const bitmap = await createImageBitmap(blob);

  try {
    const largest = Math.max(bitmap.width, bitmap.height, 1);
    const scale = largest > 800 ? 800 / largest : 1;
    const targetW = Math.max(1, Math.round(bitmap.width * scale));
    const targetH = Math.max(1, Math.round(bitmap.height * scale));

    // Step 1: Resize to 320x320 via hardware OffscreenCanvas
    const inputCanvas = new OffscreenCanvas(U2NET_SIZE, U2NET_SIZE);
    const inputCtx = inputCanvas.getContext("2d", {
      willReadFrequently: true,
    });
    if (!inputCtx) {
      throw new Error("No se pudo crear el contexto OffscreenCanvas.");
    }
    inputCtx.imageSmoothingEnabled = true;
    inputCtx.imageSmoothingQuality = "high";
    inputCtx.drawImage(bitmap, 0, 0, U2NET_SIZE, U2NET_SIZE);

    const imgData = inputCtx.getImageData(0, 0, U2NET_SIZE, U2NET_SIZE);
    const chw = rgbaToU2NetCHW(imgData.data, 4, U2NET_SIZE);

    workerScope.postMessage({
      type: "progress",
      id,
      progress: {
        phase: "processing",
        percent: 70,
        label: "Separando prenda del fondo…",
      },
    });

    // Step 2: Run fast 320x320 U2NetP inference
    const tensor = new ort.Tensor("float32", chw, [
      1,
      3,
      U2NET_SIZE,
      U2NET_SIZE,
    ]);
    const outputs = await session.run({
      [session.inputNames[0]]: tensor,
    });
    const rawMask = outputs[session.outputNames[0]].data as Float32Array;

    workerScope.postMessage({
      type: "progress",
      id,
      progress: {
        phase: "processing",
        percent: 90,
        label: "Refinando bordes…",
      },
    });

    // Step 3: Refine 320x320 mask & composite onto full-res garment via destination-in
    const maskU8 = refineU2NetMask(rawMask, U2NET_SIZE);
    const maskRgba = new Uint8ClampedArray(U2NET_SIZE * U2NET_SIZE * 4);
    for (let i = 0; i < maskU8.length; i++) {
      maskRgba[i * 4 + 3] = maskU8[i];
    }

    inputCtx.clearRect(0, 0, U2NET_SIZE, U2NET_SIZE);
    inputCtx.putImageData(
      new ImageData(maskRgba, U2NET_SIZE, U2NET_SIZE),
      0,
      0
    );

    const outCanvas = new OffscreenCanvas(targetW, targetH);
    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) {
      throw new Error("No se pudo inicializar el lienzo de salida.");
    }
    outCtx.clearRect(0, 0, targetW, targetH);
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = "high";
    outCtx.drawImage(bitmap, 0, 0, targetW, targetH);
    outCtx.globalCompositeOperation = "destination-in";
    outCtx.drawImage(inputCanvas, 0, 0, targetW, targetH);

    const resultBlob = await outCanvas.convertToBlob({
      type: "image/webp",
      quality: 0.9,
    });

    workerScope.postMessage({
      type: "result",
      id,
      blob: resultBlob,
    });
  } finally {
    bitmap.close();
  }
}

workerScope.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === "warmup") {
    jobQueue = jobQueue
      .then(() => ensureSession().then(() => undefined))
      .catch(() => undefined);
    return;
  }

  if (msg.type === "cutout") {
    const { id, blob } = msg;
    jobQueue = jobQueue.then(async () => {
      try {
        await processCutout(id, blob);
      } catch (error) {
        workerScope.postMessage({
          type: "error",
          id,
          message:
            error instanceof Error
              ? error.message
              : "Error ejecutando el recorte local.",
        });
      }
    });
  }
};
