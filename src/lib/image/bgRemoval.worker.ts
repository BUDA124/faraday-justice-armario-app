import type { BgRemovalProgress } from "./bgRemoval";

interface WorkerRequest {
  id: number;
  blob: Blob;
}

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

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse) => void;
};

workerScope.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { id, blob } = event.data;

  try {
    workerScope.postMessage({
      type: "progress",
      id,
      progress: {
        phase: "downloading",
        percent: 5,
        label: "Preparando modelo IA local…",
      },
    });

    const { removeBackground } = await import("@imgly/background-removal");

    const resultBlob = await removeBackground(blob, {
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
        workerScope.postMessage({
          type: "progress",
          id,
          progress: {
            phase: isFetch ? "downloading" : "processing",
            percent,
            label: isFetch
              ? "Descargando modelo IA local (solo la 1.ª vez)…"
              : "Recortando fondo de la prenda…",
          },
        });
      },
    });

    workerScope.postMessage({
      type: "result",
      id,
      blob: resultBlob,
    });
  } catch (error) {
    workerScope.postMessage({
      type: "error",
      id,
      message:
        error instanceof Error
          ? error.message
          : "Error ejecutando el recorte automático.",
    });
  }
};
