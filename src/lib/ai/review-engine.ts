import JSZip from "jszip";
import type { ChatCompletionContentPart } from "openai/resources/chat/completions";
import { createBailianClient, getAiModels } from "./client";

export interface AiReviewReport {
  risk_level: "low" | "medium" | "high";
  confidence: number;
  course_match: {
    matched: boolean;
    reason: string;
  };
  quality_issues: string[];
  compliance_warnings: string[];
  summary: string;
  is_scanned_estimate: boolean;
  extracted_chars: number;
  ocr_used: boolean;
  model: string;
}

export interface ReviewResourceMeta {
  title: string;
  description: string | null;
  courseName: string;
  courseAliases: string[];
  academicYear: string;
  semesterLabel: string;
  resourceTypeLabel: string;
  answerTypeLabel: string;
  paperTypeLabel: string;
  examModeLabel: string;
  fileExt: string;
}

const MAX_EXTRACTED_CHARS = 6000;
const MAX_IMAGE_DATA_URL_LEN = 820_000;
const IMAGE_DATA_URL_RE =
  /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function sanitizePageImages(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const result: string[] = [];
  for (const item of input) {
    if (
      typeof item === "string" &&
      item.length <= MAX_IMAGE_DATA_URL_LEN &&
      IMAGE_DATA_URL_RE.test(item)
    ) {
      result.push(item);
      if (result.length >= 3) break;
    }
  }
  return result;
}

async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  try {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const task = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useWorkerFetch: false,
      isEvalSupported: false,
      disableFontFace: true,
    });
    const doc = await task.promise;
    try {
      const limit = Math.min(3, doc.numPages);
      const chunks: string[] = [];
      for (let i = 1; i <= limit; i += 1) {
        const page = await doc.getPage(i);
        const tc = await page.getTextContent();
        const pageText = tc.items
          .map((it) => ("str" in it ? it.str : ""))
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        if (pageText) {
          chunks.push(`[Page ${i}] ${pageText}`);
        }
      }
      return chunks.join("\n").slice(0, MAX_EXTRACTED_CHARS);
    } finally {
      await doc.destroy().catch(() => null);
    }
  } catch (err) {
    console.warn("[ai/review-engine] PDF 文本抽取失败，将回退至图文/元数据模式:", err);
    return "";
  }
}

async function extractTextFromOoxmlBuffer(
  buffer: Buffer,
  ext: string
): Promise<string> {
  try {
    const zip = await JSZip.loadAsync(buffer);
    const xmlFiles =
      ext === "docx"
        ? ["word/document.xml"]
        : ["ppt/slides/slide1.xml", "ppt/slides/slide2.xml", "ppt/slides/slide3.xml"];
    const chunks: string[] = [];
    for (const file of xmlFiles) {
      const entry = zip.file(file);
      if (!entry) continue;
      const xml = await entry.async("string");
      const plain = xml
        .replace(/<[^>]+>/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/\s+/g, " ")
        .trim();
      if (plain) chunks.push(plain);
    }
    return chunks.join("\n").slice(0, MAX_EXTRACTED_CHARS);
  } catch {
    return "";
  }
}

function parseJsonObjectFromText(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const fenced = /```(?:json)?\s*([\s\S]*?)\s*```/i.exec(trimmed);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim()) as Record<string, unknown>;
    }
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as Record<
        string,
        unknown
      >;
    }
    throw new Error("AI 返回内容不是有效 JSON");
  }
}

function normalizeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim().slice(0, 200))
    .slice(0, 10);
}

export async function runAiResourceReview(params: {
  meta: ReviewResourceMeta;
  fileBuffer: Buffer;
  isPreviewPdf: boolean;
  pageImages?: string[];
}): Promise<AiReviewReport> {
  const { meta, fileBuffer, isPreviewPdf } = params;
  const images = sanitizePageImages(params.pageImages);

  let extractedText = "";
  if (isPreviewPdf || meta.fileExt === "pdf") {
    extractedText = await extractTextFromPdfBuffer(fileBuffer);
  } else if (meta.fileExt === "md") {
    extractedText = fileBuffer
      .toString("utf8")
      .replace(/^\uFEFF/, "")
      .trim()
      .slice(0, MAX_EXTRACTED_CHARS);
  } else if (meta.fileExt === "docx" || meta.fileExt === "pptx") {
    extractedText = await extractTextFromOoxmlBuffer(fileBuffer, meta.fileExt);
  }

  const isScannedEstimate = extractedText.length < 80;
  const client = createBailianClient();
  const models = getAiModels();

  let ocrUsed = false;
  let combinedText = extractedText;

  // 若是扫描件且前端提供了前 2~3 页缩略图，先过 qwen-vl-ocr 提纯文字与公式
  if (isScannedEstimate && images.length > 0) {
    try {
      const ocrContent: ChatCompletionContentPart[] = [
        {
          type: "text",
          text: "请提取以下学习资料/试卷前几页图片中的核心文字、标题、题目与关键公式，按页整理输出纯文本即可，不要添加多余客套话。",
        },
        ...images.map((url) => ({
          type: "image_url" as const,
          image_url: { url },
        })),
      ];

      const ocrResp = await client.chat.completions.create({
        model: models.ocr,
        temperature: 0.1,
        max_tokens: 1500,
        messages: [{ role: "user", content: ocrContent }],
      });
      const ocrText = (ocrResp.choices[0]?.message?.content || "").trim();
      if (ocrText) {
        ocrUsed = true;
        combinedText = `[OCR识别结果]\n${ocrText}`.slice(0, MAX_EXTRACTED_CHARS);
      }
    } catch (err) {
      console.warn("[ai/review-engine] qwen-vl-ocr 调用失败，继续直接由审核模型审阅:", err);
    }
  }

  const systemPrompt = `你是青岛理工大学学习资源共享平台（QUT-Hub）的内容初审助手。
请根据资料元信息、抽取文本和（如有）前几页缩略图，输出严格 JSON 体检报告（不要包含 markdown 代码块以外的额外文字）。

必须严格返回以下 JSON 结构：
{
  "risk_level": "low" | "medium" | "high",
  "confidence": 0 到 100 的整数,
  "course_match": {
    "matched": true 或 false,
    "reason": "简要说明资料内容与所选课程、资料类型是否一致"
  },
  "quality_issues": ["列出空白页、乱码、模糊不清或缺失关键页等问题，没有则为空数组"],
  "compliance_warnings": ["列出疑似涉黄涉政、引流广告二维码、整本出版教材盗版扫描或泄密风险，没有则为空数组"],
  "summary": "2~3 句简洁中文资料内容摘要，审核通过后将展示在前台详情页"
}

判定参考：
- low（绿灯）：内容清晰健康、无广告二维码或出版教材盗版风险、与课程匹配；
- medium（黄灯）：部分模糊、内容信息不足以完全确认匹配度、或存在轻度质量瑕疵需人工复核；
- high（红灯）：明显广告引流、违规内容、乱码损坏文件或严重货不对板。`;

  const metaPrompt = [
    `资料标题：${meta.title}`,
    `所属课程：${meta.courseName}${meta.courseAliases.length > 0 ? `（简称：${meta.courseAliases.join(" / ")}）` : ""}`,
    `学年学期：${meta.academicYear} · ${meta.semesterLabel}`,
    `资料类型：${meta.resourceTypeLabel} | 答案情况：${meta.answerTypeLabel} | 卷别：${meta.paperTypeLabel} | 考试形式：${meta.examModeLabel}`,
    meta.description ? `上传者补充说明：${meta.description}` : "",
    combinedText
      ? `\n抽取/OCR文本片段：\n${combinedText}`
      : "\n提示：该文件未能抽取出有效文本（可能为纯图片扫描件）。",
  ]
    .filter(Boolean)
    .join("\n");

  const userParts: ChatCompletionContentPart[] = [
    { type: "text", text: metaPrompt },
    ...images.map((url) => ({
      type: "image_url" as const,
      image_url: { url },
    })),
  ];

  const completion = await client.chat.completions.create({
    model: models.review,
    temperature: 0.1,
    max_tokens: 1000,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userParts },
    ],
  });

  const rawText = completion.choices[0]?.message?.content || "";
  const parsed = parseJsonObjectFromText(rawText);

  const rawRisk = String(parsed.risk_level || "medium").toLowerCase();
  const risk_level: AiReviewReport["risk_level"] =
    rawRisk === "low" || rawRisk === "medium" || rawRisk === "high"
      ? rawRisk
      : "medium";

  const rawConf = Number(parsed.confidence);
  const confidence = Number.isFinite(rawConf)
    ? Math.max(0, Math.min(100, Math.round(rawConf)))
    : 60;

  const cm = (parsed.course_match ?? {}) as Record<string, unknown>;
  const course_match = {
    matched: typeof cm.matched === "boolean" ? cm.matched : risk_level !== "high",
    reason:
      typeof cm.reason === "string" && cm.reason.trim()
        ? cm.reason.trim().slice(0, 300)
        : "已核对资料元信息与内容片段。",
  };

  const summary =
    typeof parsed.summary === "string" && parsed.summary.trim()
      ? parsed.summary.trim().slice(0, 600)
      : `${meta.courseName}（${meta.academicYear}）${meta.resourceTypeLabel}。`;

  return {
    risk_level,
    confidence,
    course_match,
    quality_issues: normalizeStringArray(parsed.quality_issues),
    compliance_warnings: normalizeStringArray(parsed.compliance_warnings),
    summary,
    is_scanned_estimate: isScannedEstimate,
    extracted_chars: extractedText.length,
    ocr_used: ocrUsed,
    model: models.review,
  };
}
