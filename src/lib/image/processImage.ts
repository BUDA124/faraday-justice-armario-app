export interface EncodedWebPImage {
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
}

function loadImageElement(source: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(source);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("No se pudo leer la imagen seleccionada."));
    };
    img.src = objectUrl;
  });
}

function computeTargetDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxDimension: number
): { width: number; height: number } {
  const safeW = Math.max(1, naturalWidth);
  const safeH = Math.max(1, naturalHeight);
  const largest = Math.max(safeW, safeH);
  if (largest <= maxDimension) {
    return { width: Math.round(safeW), height: Math.round(safeH) };
  }
  const scale = maxDimension / largest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("No se pudo codificar la imagen en el navegador."));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("No se pudo convertir la imagen a DataURL."));
      }
    };
    reader.onerror = () => {
      reject(new Error("Error leyendo la imagen codificada."));
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Downscales an input photo on a canvas before AI inference to protect mobile RAM.
 */
export async function downscaleImageToBlob(
  source: File | Blob,
  maxDimension = 1024
): Promise<{ blob: Blob; width: number; height: number }> {
  const img = await loadImageElement(source);
  const { width, height } = computeTargetDimensions(
    img.naturalWidth || img.width,
    img.naturalHeight || img.height,
    maxDimension
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("El navegador no pudo inicializar el lienzo 2D.");
    }
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await canvasToBlob(canvas, "image/png");
    return { blob, width, height };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function renderWebPAtDimension(
  img: HTMLImageElement,
  maxDimension: number,
  qualities: number[],
  targetMaxBytes: number
): Promise<{ blob: Blob; width: number; height: number }> {
  const { width, height } = computeTargetDimensions(
    img.naturalWidth || img.width,
    img.naturalHeight || img.height,
    maxDimension
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("El navegador no pudo inicializar el lienzo 2D.");
    }
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);

    let lastBlob: Blob | null = null;
    for (const quality of qualities) {
      const candidate = await canvasToBlob(canvas, "image/webp", quality);
      lastBlob = candidate;
      if (candidate.size <= targetMaxBytes) {
        return { blob: candidate, width, height };
      }
    }

    if (!lastBlob) {
      throw new Error("No se pudo comprimir la imagen a WebP.");
    }
    return { blob: lastBlob, width, height };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Encodes an image (with optional alpha transparency) into adaptive WebP <= 800px
 * that satisfies Firestore Spark document size limits.
 */
export async function encodeCatalogWebP(
  source: Blob | File,
  maxDimension = 800
): Promise<EncodedWebPImage> {
  const img = await loadImageElement(source);

  let result = await renderWebPAtDimension(
    img,
    maxDimension,
    [0.82, 0.72, 0.62],
    180_000
  );

  if (result.blob.size > 240_000) {
    result = await renderWebPAtDimension(
      img,
      Math.min(640, maxDimension),
      [0.62, 0.52],
      240_000
    );
  }

  const dataUrl = await blobToDataUrl(result.blob);
  if (!dataUrl.startsWith("data:image/webp;base64,")) {
    throw new Error(
      "Tu navegador no soporta codificación WebP. Prueba con Chrome, Edge o Safari reciente."
    );
  }
  if (dataUrl.length >= 390_000) {
    throw new Error(
      "La imagen es demasiado compleja para el límite de Firestore incluso tras comprimirla."
    );
  }

  return {
    dataUrl,
    width: Math.round(result.width),
    height: Math.round(result.height),
    sizeBytes: Math.round(result.blob.size),
  };
}
