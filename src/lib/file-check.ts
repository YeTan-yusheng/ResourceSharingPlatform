import { createHash } from "node:crypto";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";

export const MAX_UPLOAD_SIZE_MB =
  Number(process.env.MAX_UPLOAD_SIZE_MB) || 30;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_SIZE_MB * 1024 * 1024;
export const MAX_IMAGE_COUNT = 30;

export type DetectedFileKind = "pdf" | "docx" | "pptx" | "md" | "jpg" | "png";

export function getFileExt(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  if (idx < 0) return "";
  return fileName.slice(idx + 1).trim().toLowerCase();
}

export function isPdfMagic(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
}

export function isPngMagic(buf: Buffer): boolean {
  if (buf.length < 8) return false;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  return sig.every((b, i) => buf[i] === b);
}

export function isJpegMagic(buf: Buffer): boolean {
  return (
    buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  );
}

export function isWebpMagic(buf: Buffer): boolean {
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

export function isZipMagic(buf: Buffer): boolean {
  return (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    (buf[2] === 0x03 || buf[2] === 0x05) &&
    (buf[3] === 0x04 || buf[3] === 0x06)
  );
}

export async function validateOoxmlBuffer(
  buf: Buffer,
  expectedExt: "docx" | "pptx"
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isZipMagic(buf)) {
    return { ok: false, error: `文件内容与 .${expectedExt} 格式不匹配` };
  }
  try {
    const zip = await JSZip.loadAsync(buf);
    const hasContentTypes = Boolean(zip.file("[Content_Types].xml"));
    if (!hasContentTypes) {
      return { ok: false, error: `无效的 .${expectedExt} 文档结构` };
    }
    if (expectedExt === "docx" && !zip.file("word/document.xml")) {
      return { ok: false, error: "文件不是有效的 Word (.docx) 文档" };
    }
    if (expectedExt === "pptx" && !zip.file("ppt/presentation.xml")) {
      return { ok: false, error: "文件不是有效的 PowerPoint (.pptx) 文档" };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: `.${expectedExt} 文件已损坏或无法解析` };
  }
}

export async function validatePdfBuffer(
  buf: Buffer
): Promise<{ ok: true; pageCount: number } | { ok: false; error: string }> {
  if (!isPdfMagic(buf)) {
    return { ok: false, error: "文件内容不是有效的 PDF（魔数校验未通过）" };
  }
  try {
    const doc = await PDFDocument.load(buf, { ignoreEncryption: false });
    const pageCount = doc.getPageCount();
    if (pageCount <= 0) {
      return { ok: false, error: "PDF 文件不包含任何页面" };
    }
    return { ok: true, pageCount };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("encrypt")) {
      return {
        ok: false,
        error: "不支持上传加密或受密码保护的 PDF，请先解密后再上传",
      };
    }
    return { ok: false, error: "PDF 文件已损坏或格式不受支持" };
  }
}

export function validateMarkdownBuffer(
  buf: Buffer
): { ok: true; text: string } | { ok: false; error: string } {
  if (buf.length === 0) {
    return { ok: false, error: "Markdown 文件不能为空" };
  }
  if (
    buf.includes(0x00) ||
    isPdfMagic(buf) ||
    isZipMagic(buf) ||
    isPngMagic(buf) ||
    isJpegMagic(buf)
  ) {
    return { ok: false, error: "文件内容不是有效的 Markdown 纯文本文件" };
  }
  const hasBom =
    buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
  const payload = hasBom ? buf.subarray(3) : buf;
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(payload);
  } catch {
    return { ok: false, error: "Markdown 文件必须为有效的 UTF-8 编码纯文本" };
  }
  if (text.trim().length === 0) {
    return { ok: false, error: "Markdown 文件内容为空，请补充内容后再上传" };
  }
  return { ok: true, text };
}

export function computeSha256(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

export function computeImageSetSha256(buffers: Buffer[]): string {
  const hash = createHash("sha256");
  hash.update(`imageset:${buffers.length}:`);
  for (const buf of buffers) {
    hash.update(String(buf.length));
    hash.update(":");
    hash.update(buf);
  }
  return hash.digest("hex");
}
