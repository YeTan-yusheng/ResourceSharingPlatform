import { PDFDocument } from "pdf-lib";
import { validatePdfBuffer } from "./file-check";

export interface ImageInputItem {
  buffer: Buffer;
  kind: "jpg" | "png";
}

export async function mergeImagesToPdf(
  images: ImageInputItem[]
): Promise<{ pdfBuffer: Buffer; pageCount: number }> {
  const pdfDoc = await PDFDocument.create();

  for (const item of images) {
    const embedded =
      item.kind === "png"
        ? await pdfDoc.embedPng(item.buffer)
        : await pdfDoc.embedJpg(item.buffer);

    const { width, height } = embedded.scale(1);
    const page = pdfDoc.addPage([width, height]);
    page.drawImage(embedded, {
      x: 0,
      y: 0,
      width,
      height,
    });
  }

  const bytes = await pdfDoc.save();
  return {
    pdfBuffer: Buffer.from(bytes),
    pageCount: pdfDoc.getPageCount(),
  };
}

export async function convertOfficeToPdf(
  buffer: Buffer,
  fileName: string
): Promise<
  | { ok: true; pdfBuffer: Buffer; pageCount: number }
  | { ok: false; reason: string }
> {
  const baseUrl = (process.env.GOTENBERG_URL || "").trim().replace(/\/+$/, "");
  if (!baseUrl) {
    return { ok: false, reason: "CONVERTER_NOT_CONFIGURED" };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const form = new FormData();
    const blob = new Blob([new Uint8Array(buffer)]);
    form.append("files", blob, fileName);

    const res = await fetch(`${baseUrl}/forms/libreoffice/convert`, {
      method: "POST",
      body: form,
      signal: controller.signal,
    });

    if (!res.ok) {
      return { ok: false, reason: `CONVERTER_HTTP_${res.status}` };
    }

    const arrayBuf = await res.arrayBuffer();
    const pdfBuffer = Buffer.from(arrayBuf);
    const check = await validatePdfBuffer(pdfBuffer);
    if (!check.ok) {
      return { ok: false, reason: "CONVERTER_INVALID_PDF" };
    }

    return {
      ok: true,
      pdfBuffer,
      pageCount: check.pageCount,
    };
  } catch {
    return { ok: false, reason: "CONVERTER_UNAVAILABLE" };
  } finally {
    clearTimeout(timeout);
  }
}
