import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const srcDir = path.join(root, "node_modules", "onnxruntime-web", "dist");
const destDir = path.join(root, "public", "ort");

await mkdir(destDir, { recursive: true });

for (const file of [
  "ort-wasm-simd-threaded.wasm",
  "ort-wasm-simd-threaded.mjs",
]) {
  await copyFile(path.join(srcDir, file), path.join(destDir, file));
}
