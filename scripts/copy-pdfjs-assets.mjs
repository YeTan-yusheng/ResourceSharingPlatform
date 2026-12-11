import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const pdfjsRoot = path.join(rootDir, "node_modules", "pdfjs-dist");
const targetDir = path.join(rootDir, "public", "pdfjs");

if (!existsSync(pdfjsRoot)) {
  console.log("[copy-pdfjs-assets] pdfjs-dist 尚未安装，跳过静态资源复制。");
  process.exit(0);
}

mkdirSync(targetDir, { recursive: true });

const workerSrc = path.join(pdfjsRoot, "build", "pdf.worker.min.mjs");
const workerDest = path.join(targetDir, "pdf.worker.min.mjs");
if (existsSync(workerSrc)) {
  cpSync(workerSrc, workerDest, { force: true });
}

for (const folder of ["cmaps", "standard_fonts"]) {
  const src = path.join(pdfjsRoot, folder);
  const dest = path.join(targetDir, folder);
  if (existsSync(src)) {
    rmSync(dest, { recursive: true, force: true });
    cpSync(src, dest, { recursive: true });
  }
}

console.log("[copy-pdfjs-assets] 已复制 PDF.js worker、cmaps 与 standard_fonts 至 public/pdfjs/");
