// Copies the Tesseract worker + LSTM core files from node_modules into public/tesseract/ (D3.6, offline mode).
// Runs before `npm run dev` and `npm run build` (predev / prebuild), so the self-hosted files always match the
// installed tesseract.js / tesseract.js-core versions. The copies are git-ignored; only the language data
// (public/tesseract/lang/deu, fra, spa, ita and nld .traineddata.gz, from @tesseract.js-data/<lang>/4.0.0_best_int) are committed.
//
// Why three core files: the worker picks one at runtime by WASM SIMD support (relaxed SIMD → SIMD → plain).
// Only the -lstm variants are needed because ocr.ts uses OEM 1 (LSTM only).
import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "tesseract");

const FILES = [
  "node_modules/tesseract.js/dist/worker.min.js",
  "node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js",
  "node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
];

mkdirSync(outDir, { recursive: true });
let bytes = 0;
for (const rel of FILES) {
  const from = join(root, rel);
  const to = join(outDir, rel.split("/").pop());
  copyFileSync(from, to);
  bytes += statSync(to).size;
}
console.log(`copy-tesseract: ${FILES.length} files → public/tesseract/ (${(bytes / 1024 / 1024).toFixed(1)} MB)`);
