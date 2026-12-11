export interface BgRemovalProgress {
  phase: "downloading" | "processing";
  percent: number;
  label: string;
}

export interface BgRemovalResult {
  blob: Blob;
  didRemoveBg: boolean;
  fallbackWarning: string | null;
}

/**
 * Runs on-device background removal using quantized ISNet (~30 MB, cached in browser).
 * Falls back gracefully to the pre-scaled original image on memory or network errors.
 */
export async function removeGarmentBackground(
  preScaledBlob: Blob,
  onProgress?: (progress: BgRemovalProgress) => void
): Promise<BgRemovalResult> {
  try {
    onProgress?.({
      phase: "downloading",
      percent: 5,
      label: "Preparando modelo IA local…",
    });

    const { removeBackground } = await import("@imgly/background-removal");

    const resultBlob = await removeBackground(preScaledBlob, {
      model: "isnet_quint8",
      proxyToWorker: true,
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
  } catch (error) {
    console.warn("Background removal fallback activated:", error);
    return {
      blob: preScaledBlob,
      didRemoveBg: false,
      fallbackWarning:
        "No fue posible recortar el fondo automáticamente (memoria o conexión). Se usará la imagen original optimizada.",
    };
  }
}
