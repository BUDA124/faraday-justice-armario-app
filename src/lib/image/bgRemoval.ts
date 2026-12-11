export interface BgRemovalProgress {
  phase: "downloading" | "processing";
  percent: number;
  label: string;
}

export interface BgRemovalResult {
  blob: Blob;
  didRemoveBg: boolean;
  fallbackWarning: string | null;
  cancelled?: boolean;
}

export interface BgRemovalOptions {
  onProgress?: (progress: BgRemovalProgress) => void;
  signal?: AbortSignal;
  inactivityTimeoutMs?: number;
}

let nextJobId = 1;

function runInWorker(
  preScaledBlob: Blob,
  options: BgRemovalOptions
): Promise<BgRemovalResult> {
  const { onProgress, signal, inactivityTimeoutMs = 35_000 } = options;

  if (signal?.aborted) {
    return Promise.resolve({
      blob: preScaledBlob,
      didRemoveBg: false,
      fallbackWarning: null,
      cancelled: true,
    });
  }

  return new Promise<BgRemovalResult>((resolve, reject) => {
    const jobId = nextJobId++;
    const worker = new Worker(
      new URL("./bgRemoval.worker.ts", import.meta.url)
    );

    let settled = false;
    let inactivityTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (inactivityTimer) {
        clearTimeout(inactivityTimer);
        inactivityTimer = null;
      }
      signal?.removeEventListener("abort", handleAbort);
      worker.terminate();
    };

    const resetTimer = () => {
      if (inactivityTimer) clearTimeout(inactivityTimer);
      inactivityTimer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(
          new Error(
            "El recorte automático tardó demasiado en responder en este dispositivo."
          )
        );
      }, inactivityTimeoutMs);
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        blob: preScaledBlob,
        didRemoveBg: false,
        fallbackWarning: null,
        cancelled: true,
      });
    };

    signal?.addEventListener("abort", handleAbort, { once: true });
    resetTimer();

    worker.onmessage = (
      event: MessageEvent<
        | { type: "progress"; id: number; progress: BgRemovalProgress }
        | { type: "result"; id: number; blob: Blob }
        | { type: "error"; id: number; message: string }
      >
    ) => {
      const msg = event.data;
      if (!msg || msg.id !== jobId || settled) return;

      if (msg.type === "progress") {
        resetTimer();
        onProgress?.(msg.progress);
        return;
      }

      if (msg.type === "result") {
        settled = true;
        cleanup();
        resolve({
          blob: msg.blob,
          didRemoveBg: true,
          fallbackWarning: null,
        });
        return;
      }

      if (msg.type === "error") {
        settled = true;
        cleanup();
        reject(new Error(msg.message));
      }
    };

    worker.onerror = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(
        new Error(
          err.message || "El worker de recorte de fondo encontró un error."
        )
      );
    };

    worker.postMessage({ id: jobId, blob: preScaledBlob });
  });
}

async function runOnMainThreadFallback(
  preScaledBlob: Blob,
  onProgress?: (progress: BgRemovalProgress) => void
): Promise<BgRemovalResult> {
  onProgress?.({
    phase: "downloading",
    percent: 5,
    label: "Preparando modelo IA local…",
  });

  const { removeBackground } = await import("@imgly/background-removal");

  const resultBlob = await removeBackground(preScaledBlob, {
    model: "isnet_quint8",
    device: "cpu",
    proxyToWorker: false,
    output: {
      format: "image/webp",
      quality: 0.9,
    },
    progress: (key: string, current: number, total: number) => {
      const isFetch = key.startsWith("fetch:");
      const ratio =
        total > 0 ? Math.min(1, Math.max(0, current / total)) : 0;
      const percent = Math.round(ratio * 100);
      onProgress?.({
        phase: isFetch ? "downloading" : "processing",
        percent,
        label: isFetch
          ? "Descargando modelo IA local (solo la 1.ª vez)…"
          : "Recortando fondo de la prenda…",
      });
    },
  });

  return {
    blob: resultBlob,
    didRemoveBg: true,
    fallbackWarning: null,
  };
}

/**
 * Runs on-device background removal inside a dedicated Web Worker using quantized ISNet
 * (~44 MB, cached in browser) so the mobile UI thread never freezes.
 * Falls back gracefully to the pre-scaled original image on memory, timeout, or network errors.
 */
export async function removeGarmentBackground(
  preScaledBlob: Blob,
  onProgressOrOptions?:
    | ((progress: BgRemovalProgress) => void)
    | BgRemovalOptions
): Promise<BgRemovalResult> {
  const options: BgRemovalOptions =
    typeof onProgressOrOptions === "function"
      ? { onProgress: onProgressOrOptions }
      : (onProgressOrOptions ?? {});

  try {
    const canUseWorker =
      typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined";

    if (canUseWorker) {
      return await runInWorker(preScaledBlob, options);
    }

    if (options.signal?.aborted) {
      return {
        blob: preScaledBlob,
        didRemoveBg: false,
        fallbackWarning: null,
        cancelled: true,
      };
    }

    return await runOnMainThreadFallback(preScaledBlob, options.onProgress);
  } catch (error) {
    if (options.signal?.aborted) {
      return {
        blob: preScaledBlob,
        didRemoveBg: false,
        fallbackWarning: null,
        cancelled: true,
      };
    }
    console.warn("Background removal fallback activated:", error);
    return {
      blob: preScaledBlob,
      didRemoveBg: false,
      fallbackWarning:
        "No fue posible recortar el fondo automáticamente (memoria, tiempo o conexión). Se usará la imagen original optimizada.",
    };
  }
}
