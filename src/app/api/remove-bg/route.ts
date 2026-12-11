import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type * as OrtNamespace from "onnxruntime-web";
import {
  U2NET_SIZE,
  refineU2NetMask,
  rgbaToU2NetCHW,
} from "@/lib/image/u2netMask";

export const runtime = "nodejs";
export const maxDuration = 60;

type OrtModule = typeof OrtNamespace;

let ortPromise: Promise<OrtModule> | null = null;
let sessionPromise: Promise<OrtNamespace.InferenceSession> | null = null;
let inferenceLock: Promise<void> = Promise.resolve();

async function getOrt(): Promise<OrtModule> {
  if (!ortPromise) {
    ortPromise = import("onnxruntime-web").then((mod) => {
      const resolved = (
        "InferenceSession" in mod
          ? mod
          : (mod as { default: OrtModule }).default
      ) as OrtModule;
      resolved.env.wasm.numThreads = 1;
      resolved.env.wasm.proxy = false;
      return resolved;
    });
  }
  return ortPromise;
}

async function getSession(): Promise<OrtNamespace.InferenceSession> {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const [ort, modelBuffer] = await Promise.all([
        getOrt(),
        readFile(path.join(process.cwd(), "public", "models", "u2netp.onnx")),
      ]);
      return ort.InferenceSession.create(modelBuffer, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
      });
    })().catch((err) => {
      sessionPromise = null;
      throw err;
    });
  }
  return sessionPromise;
}

function runExclusive<T>(fn: () => Promise<T>): Promise<T> {
  const next = inferenceLock.then(fn, fn);
  inferenceLock = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export async function GET() {
  try {
    await getSession();
    return Response.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Failed to initialize model",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.arrayBuffer();
    if (body.byteLength === 0 || body.byteLength > 10 * 1024 * 1024) {
      return Response.json(
        { error: "Tamaño de imagen inválido." },
        { status: 400 }
      );
    }

    const inputBuffer = Buffer.from(body);

    const [ort, session, origDecoded] = await Promise.all([
      getOrt(),
      getSession(),
      sharp(inputBuffer)
        .rotate()
        .resize(800, 800, { fit: "inside", withoutEnlargement: true })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true }),
    ]);

    const { data: origRgba, info: origInfo } = origDecoded;

    const { data: resizedRgba, info: resizedInfo } = await sharp(origRgba, {
      raw: {
        width: origInfo.width,
        height: origInfo.height,
        channels: 4,
      },
    })
      .resize(U2NET_SIZE, U2NET_SIZE, { fit: "fill", kernel: "lanczos3" })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const chw = rgbaToU2NetCHW(
      resizedRgba,
      resizedInfo.channels,
      U2NET_SIZE
    );

    const rawMask = await runExclusive(async () => {
      const inputTensor = new ort.Tensor("float32", chw, [
        1,
        3,
        U2NET_SIZE,
        U2NET_SIZE,
      ]);
      const outputs = await session.run({
        [session.inputNames[0]]: inputTensor,
      });
      const firstOutput = outputs[session.outputNames[0]];
      return firstOutput.data as Float32Array;
    });

    const maskU8 = refineU2NetMask(rawMask, U2NET_SIZE);

    const { data: resizedMask, info: maskInfo } = await sharp(
      Buffer.from(maskU8),
      {
        raw: { width: U2NET_SIZE, height: U2NET_SIZE, channels: 1 },
      }
    )
      .resize(origInfo.width, origInfo.height, {
        fit: "fill",
        kernel: "cubic",
      })
      .toColourspace("b-w")
      .raw()
      .toBuffer({ resolveWithObject: true });

    const outRgba = Buffer.from(origRgba);
    const totalPixels = origInfo.width * origInfo.height;
    for (let p = 0; p < totalPixels; p++) {
      outRgba[p * 4 + 3] = resizedMask[p * maskInfo.channels];
    }

    const webpBuffer = await sharp(outRgba, {
      raw: {
        width: origInfo.width,
        height: origInfo.height,
        channels: 4,
      },
    })
      .webp({ quality: 86, alphaQuality: 90 })
      .toBuffer();

    return new Response(new Uint8Array(webpBuffer), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("/api/remove-bg error:", error);
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error recortando fondo en el servidor.",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
