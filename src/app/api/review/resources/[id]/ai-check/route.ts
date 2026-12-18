import { NextRequest, NextResponse } from "next/server";
import type { AiRiskLevel, ReviewDecision } from "@prisma/client";
import { requireApiRole } from "@/lib/auth";
import { runAiResourceReview } from "@/lib/ai/review-engine";
import { prisma } from "@/lib/prisma";
import {
  ANSWER_TYPE_LABELS,
  EXAM_MODE_LABELS,
  PAPER_TYPE_LABELS,
  RESOURCE_TYPE_LABELS,
  SEMESTER_LABELS,
} from "@/lib/resource-labels";
import { getAiRuntimeStatus } from "@/lib/site-config";
import { getStorageAdapter } from "@/lib/storage";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["ADMIN", "SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const aiStatus = await getAiRuntimeStatus();
  if (!aiStatus.enabled) {
    return NextResponse.json(
      { error: "当前站点已关闭 AI 自动初审（AI_ENABLED=false），请直接使用人工审核。" },
      { status: 400 }
    );
  }
  if (!aiStatus.apiKeyConfigured) {
    return NextResponse.json(
      { error: "服务端尚未配置 AI_API_KEY，无法调用阿里云百炼服务。" },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const resource = await prisma.resource.findUnique({
    where: { id },
    include: {
      course: { select: { name: true, aliases: true } },
    },
  });

  if (!resource) {
    return NextResponse.json({ error: "资料不存在" }, { status: 404 });
  }
  if (resource.status !== "PENDING" && resource.status !== "AI_REVIEWING") {
    return NextResponse.json(
      { error: "仅待审核状态的资料支持触发 AI 初审" },
      { status: 400 }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    pageImages?: unknown;
  };
  const pageImages = Array.isArray(body?.pageImages)
    ? (body.pageImages as string[])
    : [];

  const targetKey = resource.previewPdfKey || resource.storageKey;
  const storage = getStorageAdapter();
  const exists = await storage.exists(targetKey);
  if (!exists) {
    return NextResponse.json(
      { error: "存储中未找到可审阅的文件" },
      { status: 404 }
    );
  }

  const locked = await prisma.resource.updateMany({
    where: { id: resource.id, status: "PENDING" },
    data: { status: "AI_REVIEWING" },
  });
  if (locked.count === 0) {
    return NextResponse.json(
      { error: "该资料正在执行 AI 初审或状态已变更，请勿重复提交" },
      { status: 409 }
    );
  }

  try {
    const fileBuffer = await storage.getObject(targetKey);
    const report = await runAiResourceReview({
      meta: {
        title: resource.title,
        description: resource.description,
        courseName: resource.course.name,
        courseAliases: resource.course.aliases,
        academicYear: resource.academicYear,
        semesterLabel: SEMESTER_LABELS[resource.semester],
        resourceTypeLabel: RESOURCE_TYPE_LABELS[resource.resourceType],
        answerTypeLabel: ANSWER_TYPE_LABELS[resource.answerType],
        paperTypeLabel: PAPER_TYPE_LABELS[resource.paperType],
        examModeLabel: EXAM_MODE_LABELS[resource.examMode],
        fileExt: resource.fileExt,
      },
      fileBuffer,
      isPreviewPdf: Boolean(resource.previewPdfKey),
      pageImages,
    });

    const aiRiskLevel: AiRiskLevel =
      report.risk_level === "low"
        ? "LOW"
        : report.risk_level === "high"
          ? "HIGH"
          : "MEDIUM";
    const decision: ReviewDecision =
      report.risk_level === "low"
        ? "PASS"
        : report.risk_level === "high"
          ? "REJECT"
          : "FLAG";

    const [updatedResource, reviewRecord] = await prisma.$transaction([
      prisma.resource.update({
        where: { id: resource.id },
        data: {
          status: "PENDING",
          aiRiskLevel,
          aiConfidence: report.confidence,
          aiSummary: report.summary,
        },
      }),
      prisma.reviewRecord.create({
        data: {
          resourceId: resource.id,
          stage: "AI",
          decision,
          aiModel: report.model,
          aiRiskLevel,
          aiConfidence: report.confidence,
          aiReportJson: report as unknown as object,
          comment: report.course_match.reason,
        },
      }),
    ]);

    return NextResponse.json({
      resource: updatedResource,
      reviewRecord,
      report,
    });
  } catch (err) {
    // 异常时恢复回 PENDING，避免卡死在 AI_REVIEWING
    await prisma.resource
      .update({
        where: { id: resource.id },
        data: { status: "PENDING" },
      })
      .catch(() => null);

    console.error("[review/ai-check] AI 初审失败:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `AI 初审执行失败：${err.message}`
            : "AI 初审执行失败，请稍后重试或直接人工审核",
      },
      { status: 502 }
    );
  }
}
