export const U2NET_SIZE = 320;

/**
 * Converts a 320x320 RGBA (or RGB) pixel buffer into an ImageNet-normalized
 * [1, 3, 320, 320] NCHW Float32Array expected by U2NetP.
 */
export function rgbaToU2NetCHW(
  pixels: Uint8Array | Uint8ClampedArray,
  channels = 4,
  size = U2NET_SIZE
): Float32Array {
  const stride = size * size;
  const chw = new Float32Array(3 * stride);

  let maxVal = 1;
  const totalBytes = stride * channels;
  for (let i = 0; i < totalBytes; i += channels) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    if (r > maxVal) maxVal = r;
    if (g > maxVal) maxVal = g;
    if (b > maxVal) maxVal = b;
  }

  for (let i = 0, p = 0; p < stride; p++, i += channels) {
    chw[p] = (pixels[i] / maxVal - 0.485) / 0.229;
    chw[p + stride] = (pixels[i + 1] / maxVal - 0.456) / 0.224;
    chw[p + stride * 2] = (pixels[i + 2] / maxVal - 0.406) / 0.225;
  }

  return chw;
}

/**
 * Refines a raw 320x320 U2Net saliency map into a clean 0..255 alpha mask:
 * 1. Contrast-stretches to suppress faint background haze.
 * 2. Applies 3x3 morphological opening (erode -> dilate) to snap thin background lines (e.g. tile grout).
 * 3. Removes isolated background speckles via connected-component filtering.
 * 4. Smooths silhouette boundaries with a 3x3 Gaussian-like kernel.
 */
export function refineU2NetMask(
  rawMask: ArrayLike<number>,
  size = U2NET_SIZE
): Uint8Array {
  const stride = size * size;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < stride; i++) {
    const v = rawMask[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const span = max - min || 1;

  const clean = new Float32Array(stride);
  const rawBin = new Uint8Array(stride);
  for (let i = 0; i < stride; i++) {
    const n = (rawMask[i] - min) / span;
    const c = n <= 0.28 ? 0 : n >= 0.9 ? 1 : (n - 0.28) / 0.62;
    clean[i] = c;
    rawBin[i] = c > 0.22 ? 1 : 0;
  }

  // 3x3 erosion
  const eroded = new Uint8Array(stride);
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const idx = y * size + x;
      if (
        rawBin[idx] &&
        rawBin[idx - 1] &&
        rawBin[idx + 1] &&
        rawBin[idx - size] &&
        rawBin[idx + size]
      ) {
        eroded[idx] = 1;
      }
    }
  }

  // 3x3 dilation
  const solid = new Uint8Array(stride);
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const idx = y * size + x;
      if (
        eroded[idx] ||
        eroded[idx - 1] ||
        eroded[idx + 1] ||
        eroded[idx - size] ||
        eroded[idx + size] ||
        eroded[idx - size - 1] ||
        eroded[idx - size + 1] ||
        eroded[idx + size - 1] ||
        eroded[idx + size + 1]
      ) {
        solid[idx] = 1;
      }
    }
  }

  // Connected-component filtering to keep main garment(s), e.g. a pair of shoes
  const labels = new Int32Array(stride);
  const queue = new Int32Array(stride);
  const compSizes: number[] = [0];
  let currentLabel = 0;

  for (let i = 0; i < stride; i++) {
    if (!solid[i] || labels[i] !== 0) continue;
    currentLabel++;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    labels[i] = currentLabel;
    let count = 0;

    while (head < tail) {
      const idx = queue[head++];
      count++;
      const x = idx % size;
      const y = (idx - x) / size;

      if (x > 0 && solid[idx - 1] && labels[idx - 1] === 0) {
        labels[idx - 1] = currentLabel;
        queue[tail++] = idx - 1;
      }
      if (x + 1 < size && solid[idx + 1] && labels[idx + 1] === 0) {
        labels[idx + 1] = currentLabel;
        queue[tail++] = idx + 1;
      }
      if (y > 0 && solid[idx - size] && labels[idx - size] === 0) {
        labels[idx - size] = currentLabel;
        queue[tail++] = idx - size;
      }
      if (y + 1 < size && solid[idx + size] && labels[idx + size] === 0) {
        labels[idx + size] = currentLabel;
        queue[tail++] = idx + size;
      }
    }

    compSizes.push(count);
  }

  let maxComp = 0;
  for (let l = 1; l < compSizes.length; l++) {
    if (compSizes[l] > maxComp) maxComp = compSizes[l];
  }

  // Guard: only zero out background if a meaningful foreground subject was detected
  if (maxComp >= 60) {
    const minKeepSize = Math.max(80, Math.floor(maxComp * 0.04));
    for (let i = 0; i < stride; i++) {
      const l = labels[i];
      if (l === 0 || compSizes[l] < minKeepSize) {
        clean[i] = 0;
      }
    }
  }

  // 3x3 edge feathering
  const out = new Uint8Array(stride);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const center = clean[idx];
      if (
        center === 0 ||
        center === 1 ||
        x === 0 ||
        y === 0 ||
        x === size - 1 ||
        y === size - 1
      ) {
        out[idx] = Math.round(center * 255);
        continue;
      }
      const sum =
        clean[idx - size - 1] +
        clean[idx - size] * 2 +
        clean[idx - size + 1] +
        clean[idx - 1] * 2 +
        center * 4 +
        clean[idx + 1] * 2 +
        clean[idx + size - 1] +
        clean[idx + size] * 2 +
        clean[idx + size + 1];
      out[idx] = Math.round((sum / 16) * 255);
    }
  }

  return out;
}
