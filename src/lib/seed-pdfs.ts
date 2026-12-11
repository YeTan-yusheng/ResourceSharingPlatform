import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getStorageAdapter } from "./storage";

export interface SeedPdfMeta {
  courseCode: string;
  englishTitle: string;
  academicYear: string;
  semesterLabel: string;
  paperType: string;
  pageCount: number;
  topics: string[];
}

function buildPageLines(meta: SeedPdfMeta, pageNum: number): string[] {
  const topic = meta.topics[(pageNum - 1) % meta.topics.length] || "Core Knowledge";
  return [
    `Topic Focus: ${topic}`,
    "",
    `Problem ${pageNum}.1 (Analytical & Calculation):`,
    `Given a standard QUT ${meta.courseCode} scenario on ${topic},`,
    `derive the key expression and verify boundary conditions step by step.`,
    "",
    `Key Formula Reference:`,
    `  f(n) = sum_{i=1..n} (alpha * x_i + beta) / sqrt(n^2 + 1)`,
    `  Complexity / Convergence: O(n log n) under standard assumptions.`,
    "",
    `Problem ${pageNum}.2 (Short Answer / Pseudocode):`,
    `  function solve_${meta.courseCode.toLowerCase()}(input):`,
    `    initialize state <- empty`,
    `    for each item in input: update(state, item)`,
    `    return verify(state)`,
    "",
    `Study Tip: Highlight any text above or switch to Pin mode to drop`,
    `a coordinate note inside the dashed diagram box below.`,
  ];
}

export async function generateSeedPdfBuffer(
  meta: SeedPdfMeta
): Promise<{ buffer: Buffer; pageCount: number }> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await doc.embedFont(StandardFonts.Courier);

  const totalPages = Math.max(2, Math.min(8, meta.pageCount));

  for (let p = 1; p <= totalPages; p += 1) {
    const page = doc.addPage([595.28, 841.89]); // A4
    const { width, height } = page.getSize();

    // 顶部青理蓝页眉条
    page.drawRectangle({
      x: 42,
      y: height - 74,
      width: width - 84,
      height: 36,
      color: rgb(0.055, 0.275, 0.6),
    });

    page.drawText(`QUT-Hub Study Preview  |  ${meta.courseCode}`, {
      x: 54,
      y: height - 59,
      size: 12,
      font: fontBold,
      color: rgb(1, 1, 1),
    });

    const safeYear = /^[\x20-\x7E]+$/.test(meta.academicYear)
      ? meta.academicYear
      : "Multi-Year";
    page.drawText(`${safeYear} (${meta.semesterLabel}) - ${meta.paperType}`, {
      x: width - 250,
      y: height - 58,
      size: 9,
      font: fontRegular,
      color: rgb(0.88, 0.93, 1),
    });

    // 文档标题
    page.drawText(meta.englishTitle, {
      x: 46,
      y: height - 108,
      size: 14,
      font: fontBold,
      color: rgb(0.06, 0.09, 0.16),
    });

    page.drawLine({
      start: { x: 46, y: height - 120 },
      end: { x: width - 46, y: height - 120 },
      thickness: 1,
      color: rgb(0.85, 0.88, 0.93),
    });

    // 可选中文本主体（供划词高亮测试）
    const lines = buildPageLines(meta, p);
    let cursorY = height - 148;
    for (const line of lines) {
      const isCode = line.startsWith("  ");
      const isHeading = line.startsWith("Topic Focus:") || line.startsWith("Problem ");
      page.drawText(line, {
        x: 48,
        y: cursorY,
        size: isCode ? 10 : isHeading ? 11.5 : 10.5,
        font: isCode ? fontMono : isHeading ? fontBold : fontRegular,
        color: isCode
          ? rgb(0.12, 0.23, 0.42)
          : rgb(0.14, 0.17, 0.23),
      });
      cursorY -= isCode ? 17 : 20;
    }

    // 矢量画框区域（模拟扫描件图区，供坐标图钉批注测试）
    const boxY = 140;
    const boxH = 190;
    page.drawRectangle({
      x: 48,
      y: boxY,
      width: width - 96,
      height: boxH,
      borderColor: rgb(0.58, 0.64, 0.72),
      borderWidth: 1,
      color: rgb(0.97, 0.98, 1),
    });

    page.drawText(`Figure / Scratch Pad Zone (Page ${p} of ${totalPages})`, {
      x: 64,
      y: boxY + boxH - 26,
      size: 10.5,
      font: fontBold,
      color: rgb(0.055, 0.275, 0.6),
    });

    page.drawText("Drop a Pin annotation anywhere inside this diagram region.", {
      x: 64,
      y: boxY + boxH - 46,
      size: 9.5,
      font: fontRegular,
      color: rgb(0.39, 0.45, 0.55),
    });

    // 示意几何图形
    page.drawCircle({
      x: 165,
      y: boxY + 78,
      size: 38,
      borderColor: rgb(0.055, 0.275, 0.6),
      borderWidth: 1.5,
    });
    page.drawRectangle({
      x: 270,
      y: boxY + 42,
      width: 190,
      height: 74,
      borderColor: rgb(0.18, 0.45, 0.78),
      borderWidth: 1.5,
    });
    page.drawLine({
      start: { x: 203, y: boxY + 78 },
      end: { x: 270, y: boxY + 78 },
      thickness: 1.5,
      color: rgb(0.055, 0.275, 0.6),
    });

    // 页脚
    page.drawText(
      `QUT-Hub (Qingdao University of Technology)  -  Page ${p} / ${totalPages}`,
      {
        x: 48,
        y: 44,
        size: 9,
        font: fontRegular,
        color: rgb(0.45, 0.5, 0.58),
      }
    );
  }

  const bytes = await doc.save();
  return {
    buffer: Buffer.from(bytes),
    pageCount: totalPages,
  };
}

export async function ensureSeedPdf(
  key: string,
  meta: SeedPdfMeta
): Promise<{ size: number; pageCount: number }> {
  const storage = getStorageAdapter();
  const existing = await storage.getObjectMeta(key);
  if (existing && existing.size > 0) {
    return {
      size: existing.size,
      pageCount: Math.max(2, Math.min(8, meta.pageCount)),
    };
  }

  const { buffer, pageCount } = await generateSeedPdfBuffer(meta);
  await storage.putObject(key, buffer, { contentType: "application/pdf" });
  return { size: buffer.length, pageCount };
}
