import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import type {
  AnswerType,
  ExamMode,
  PaperType,
  ResourceType,
  Semester,
} from "@prisma/client";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  VALID_ANSWER_TYPES,
  VALID_EXAM_MODES,
  VALID_PAPER_TYPES,
  VALID_RESOURCE_TYPES,
  VALID_SEMESTERS,
} from "@/lib/resource-labels";
import { getStorageAdapter } from "@/lib/storage";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["ADMIN", "SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    action?: unknown;
    comment?: unknown;
    metadata?: Record<string, unknown>;
  } | null;

  if (!body || (body.action !== "APPROVE" && body.action !== "REJECT")) {
    return NextResponse.json({ error: "无效的审核动作" }, { status: 400 });
  }

  const comment = typeof body.comment === "string" ? body.comment.trim() : "";
  if (comment.length > 500) {
    return NextResponse.json({ error: "审核批注不能超过 500 字" }, { status: 400 });
  }
  if (body.action === "REJECT" && !comment) {
    return NextResponse.json({ error: "驳回资料必须填写驳回原因" }, { status: 400 });
  }

  const existing = await prisma.resource.findUnique({
    where: { id },
    include: {
      course: { select: { id: true, isApproved: true } },
      uploader: {
        select: { id: true, dailyDownloadBonus: true },
      },
    },
  });

  if (!existing) {
    return NextResponse.json({ error: "资料不存在" }, { status: 404 });
  }

  const meta = body.metadata || {};
  const nextData: {
    schoolId?: string;
    campusId?: string | null;
    courseId?: string;
    title?: string;
    academicYear?: string;
    semester?: Semester;
    resourceType?: ResourceType;
    answerType?: AnswerType;
    paperType?: PaperType;
    examMode?: ExamMode;
    aiSummary?: string | null;
  } = {};

  if (typeof meta.title === "string" && meta.title.trim()) {
    nextData.title = meta.title.trim().slice(0, 120);
  }
  if (typeof meta.academicYear === "string" && meta.academicYear.trim()) {
    nextData.academicYear = meta.academicYear.trim().slice(0, 30);
  }
  if (typeof meta.semester === "string" && VALID_SEMESTERS.has(meta.semester)) {
    nextData.semester = meta.semester as Semester;
  }
  if (
    typeof meta.resourceType === "string" &&
    VALID_RESOURCE_TYPES.has(meta.resourceType)
  ) {
    nextData.resourceType = meta.resourceType as ResourceType;
  }
  if (
    typeof meta.answerType === "string" &&
    VALID_ANSWER_TYPES.has(meta.answerType)
  ) {
    nextData.answerType = meta.answerType as AnswerType;
  }
  if (
    typeof meta.paperType === "string" &&
    VALID_PAPER_TYPES.has(meta.paperType)
  ) {
    nextData.paperType = meta.paperType as PaperType;
  }
  if (typeof meta.examMode === "string" && VALID_EXAM_MODES.has(meta.examMode)) {
    nextData.examMode = meta.examMode as ExamMode;
  }
  if (meta.aiSummary !== undefined) {
    nextData.aiSummary =
      typeof meta.aiSummary === "string" && meta.aiSummary.trim()
        ? meta.aiSummary.trim().slice(0, 800)
        : null;
  }

  if (typeof meta.courseId === "string" && meta.courseId !== existing.courseId) {
    const targetCourse = await prisma.course.findUnique({
      where: { id: meta.courseId },
      select: { id: true, schoolId: true, campusId: true },
    });
    if (!targetCourse) {
      return NextResponse.json({ error: "目标课程不存在" }, { status: 400 });
    }
    nextData.courseId = targetCourse.id;
    nextData.schoolId = targetCourse.schoolId;
    nextData.campusId = targetCourse.campusId;
  }

  const targetCourseId = nextData.courseId || existing.courseId;

  const updated = await prisma.$transaction(async (tx) => {
    if (body.action === "APPROVE") {
      const resource = await tx.resource.update({
        where: { id: existing.id },
        data: {
          ...nextData,
          status: "PUBLISHED",
          publishedAt: existing.publishedAt ?? new Date(),
        },
      });

      // 新课程补充申请随资料一并过审
      await tx.course.updateMany({
        where: { id: targetCourseId, isApproved: false },
        data: { isApproved: true },
      });

      await tx.reviewRecord.create({
        data: {
          resourceId: existing.id,
          stage: "HUMAN",
          reviewerId: auth.user.id,
          decision: "PASS",
          comment: comment || "人工审核通过并发布",
        },
      });

      // 首次发布时奖励上传者贡献积分与额外每日下载配额（上限 +10）
      if (existing.status !== "PUBLISHED") {
        const nextBonus = Math.min(10, existing.uploader.dailyDownloadBonus + 1);
        await tx.user.update({
          where: { id: existing.uploaderId },
          data: {
            contributionScore: { increment: 10 },
            dailyDownloadBonus: nextBonus,
          },
        });
      }

      return resource;
    }

    const resource = await tx.resource.update({
      where: { id: existing.id },
      data: {
        ...nextData,
        status: "REJECTED",
        previewPdfKey: null,
      },
    });

    await tx.reviewRecord.create({
      data: {
        resourceId: existing.id,
        stage: "HUMAN",
        reviewerId: auth.user.id,
        decision: "REJECT",
        comment,
      },
    });

    return resource;
  });

  if (body.action === "REJECT") {
    const storage = getStorageAdapter();
    const keysToDelete = new Set<string>([existing.storageKey]);
    if (existing.previewPdfKey) keysToDelete.add(existing.previewPdfKey);
    await Promise.all(
      Array.from(keysToDelete).map((k) => storage.deleteObject(k).catch(() => null))
    );
  }

  revalidateTag("catalog");

  return NextResponse.json({ resource: updated });
}
