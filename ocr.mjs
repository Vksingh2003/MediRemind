import { mkdirSync, copyFileSync } from "node:fs";
mkdirSync("frontend/dist/ocr", { recursive: true });
for (let file of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
])
  copyFileSync(
    "node_modules/" + file,
    "frontend/dist/ocr/" + file.split("/").at(-1),
  );
