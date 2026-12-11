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
}

type WorkerInboundMessage =
  | { type: "progress"; id: number; progress: BgRemovalProgress }
  | { type: "result"; id: number; blob: Blob }
  | { type: "error"; id: number; message: string };

interface ActiveJob {
  onProgress?: (progress: BgRemovalProgress) => void;
  resolve: (res: BgRemovalResult) => void;
  reject: (err: Error) => void;
  fallbackBlob: Blob;
}

let nextJobId = 1;
let sharedWorker: Worker | null = null;
const pendingJobs = new Map<number, ActiveJob>();
let lastServerPrewarmAt = 0;

function resetSharedWorker(reason?: Error): void {
  if (sharedWorker) {
    sharedWorker.terminate();
    sharedWorker = null;
  }
  if (reason && pendingJobs.size > 0) {
    const entries = Array.from(pendingJobs.values());
    pendingJobs.clear();
    for (const job of entries) {
      job.reject(reason);
    }
  } else {
    pendingJobs.clear();
  }
}

function getOrCreateWorker(): Worker {
  if (!sharedWorker) {
    const worker = new Worker(
      new URL("./bgRemoval.worker.ts", import.meta.url)
    );

    worker.onmessage = (event: MessageEvent<WorkerInboundMessage>) => {
      const msg = event.data;
      if (!msg || typeof msg.id !== "number") return;
      const job = pendingJobs.get(msg.id);
      if (!job) return;

      if (msg.type === "progress") {
        job.onProgress?.(msg.progress);
        return;
      }

      if (msg.type === "result") {
        pendingJobs.delete(msg.id);
        job.resolve({
          blob: msg.blob,
          didRemoveBg: true,
          fallbackWarning: null,
        });
        return;
      }

      if (msg.type === "error") {
        pendingJobs.delete(msg.id);
        job.reject(new Error(msg.message));
      }
    };

    worker.onerror = (err) => {
      resetSharedWorker(
        new Error(
          err.message || "El worker de recorte de fondo encontró un error."
        )
      );
    };

    sharedWorker = worker;
  }
  return sharedWorker;
}

/**
 * Pre-warms the server endpoint (when online) or the persistent local Web Worker
 * (when offline) as soon as the user opens the photo selector, shaving off cold-start time.
 */
export function prewarmBgRemoval(): void {
  if (typeof window === "undefined") return;

  const isOnline =
    typeof navigator === "undefined" || navigator.onLine !== false;

  if (isOnline) {
    const now = Date.now();
    if (now - lastServerPrewarmAt > 45_000) {
      lastServerPrewarmAt = now;
      fetch("/api/remove-bg", { method: "GET", cache: "no-store" }).catch(
        () => {
          // Non-blocking warmup
        }
      );
    }
    return;
  }

  if (
    typeof Worker !== "undefined" &&
    typeof OffscreenCanvas !== "undefined"
  ) {
    try {
      const worker = getOrCreateWorker();
      worker.postMessage({ type: "warmup" });
    } catch {
      // Ignore warmup failures
    }
  }
}

async function tryServerCutout(
  preScaledBlob: Blob,
  options: BgRemovalOptions
): Promise<Blob | null> {
  const { onProgress, signal } = options;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return null;
  }

  onProgress?.({
    phase: "processing",
    percent: 25,
    label: "Recortando fondo…",
  });

  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), 25_000);
  const onCallerAbort = () => timeoutController.abort();
  signal?.addEventListener("abort", onCallerAbort, { once: true });

  // Smooth optimistic progress while server responds (~1-2s)
  let pct = 25;
  const progressTicker = setInterval(() => {
    pct = Math.min(88, pct + 12);
    onProgress?.({
      phase: "processing",
      percent: pct,
      label: "Recortando fondo…",
    });
  }, 350);

  try {
    const response = await fetch("/api/remove-bg", {
      method: "POST",
      headers: {
        "Content-Type": preScaledBlob.type || "image/webp",
      },
      body: preScaledBlob,
      signal: timeoutController.signal,
    });

    if (!response.ok) {
      return null;
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("image/")) {
      return null;
    }

    const cutoutBlob = await response.blob();
    if (cutoutBlob.size === 0) {
      return null;
    }

    onProgress?.({
      phase: "processing",
      percent: 100,
      label: "Fondo recortado",
    });
    return cutoutBlob;
  } catch {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    return null;
  } finally {
    clearInterval(progressTicker);
    clearTimeout(timeoutId);
    signal?.removeEventListener("abort", onCallerAbort);
  }
}

function runInPersistentWorker(
  preScaledBlob: Blob,
  options: BgRemovalOptions
): Promise<BgRemovalResult> {
  const { onProgress, signal } = options;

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
    let worker: Worker;
    try {
      worker = getOrCreateWorker();
    } catch (err) {
      reject(
        err instanceof Error
          ? err
          : new Error("No se pudo iniciar el worker local.")
      );
      return;
    }

    // Generous 120s hard safety limit (never prematurely kills normal mobile inference)
    const hardTimeoutId = setTimeout(() => {
      if (!pendingJobs.has(jobId)) return;
      pendingJobs.delete(jobId);
      signal?.removeEventListener("abort", handleAbort);
      resetSharedWorker();
      reject(new Error("Tiempo agotado procesando el recorte local."));
    }, 120_000);

    const handleAbort = () => {
      clearTimeout(hardTimeoutId);
      const wasActive = pendingJobs.delete(jobId);
      // Terminate busy worker immediately to free mobile CPU/RAM when user cancels
      if (wasActive && pendingJobs.size === 0) {
        resetSharedWorker();
      }
      resolve({
        blob: preScaledBlob,
        didRemoveBg: false,
        fallbackWarning: null,
        cancelled: true,
      });
    };

    signal?.addEventListener("abort", handleAbort, { once: true });

    pendingJobs.set(jobId, {
      onProgress,
      fallbackBlob: preScaledBlob,
      resolve: (res) => {
        clearTimeout(hardTimeoutId);
        signal?.removeEventListener("abort", handleAbort);
        resolve(res);
      },
      reject: (err) => {
        clearTimeout(hardTimeoutId);
        signal?.removeEventListener("abort", handleAbort);
        reject(err);
      },
    });

    worker.postMessage({ type: "cutout", id: jobId, blob: preScaledBlob });
  });
}

/**
 * Dual-engine garment background removal:
 * 1. Primary (online): Fast Vercel server API (/api/remove-bg) — 0 MB download on mobile, ~1-2s.
 * 2. Fallback (offline or server unavailable): Persistent Web Worker running compact U2NetP (4.5 MB).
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

  if (options.signal?.aborted) {
    return {
      blob: preScaledBlob,
      didRemoveBg: false,
      fallbackWarning: null,
      cancelled: true,
    };
  }

  try {
    // Tier 1: Fast server cutout (0 MB model download on phone)
    const serverCutout = await tryServerCutout(preScaledBlob, options);
    if (options.signal?.aborted) {
      return {
        blob: preScaledBlob,
        didRemoveBg: false,
        fallbackWarning: null,
        cancelled: true,
      };
    }
    if (serverCutout) {
      return {
        blob: serverCutout,
        didRemoveBg: true,
        fallbackWarning: null,
      };
    }

    // Tier 2: Persistent local Web Worker fallback (works 100% offline)
    const canUseWorker =
      typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined";

    if (!canUseWorker) {
      throw new Error(
        "Este navegador no soporta recorte local sin conexión."
      );
    }

    return await runInPersistentWorker(preScaledBlob, options);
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
        "No fue posible recortar el fondo automáticamente. Se usará la imagen original optimizada.",
    };
  }
}
