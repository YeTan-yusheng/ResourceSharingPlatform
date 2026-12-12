import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(["ADMIN", "SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as {
    resourceIds?: unknown;
  };

  const requestedIds = Array.isArray(body?.resourceIds)
    ? body.resourceIds.filter((id): id is string => typeof id === "string" && id.length > 0)
    : null;

  // 严格只放行：待审 + AI 绿灯 (LOW) + 置信度 >= 90
  const candidates = await prisma.resource.findMany({
    where: {
      ...(requestedIds ? { id: { in: requestedIds } } : {}),
      status: "PENDING",
      aiRiskLevel: "LOW",
      aiConfidence: { gte: 90 },
    },
    select: {
      id: true,
      courseId: true,
      uploaderId: true,
      uploader: { select: { dailyDownloadBonus: true } },
    },
  });

  if (candidates.length === 0) {
    return NextResponse.json({
      approvedCount: 0,
      skippedCount: requestedIds ? requestedIds.length : 0,
      approvedIds: [],
    });
  }

  const now = new Date();
  const approvedIds = candidates.map((c) => c.id);
  const courseIds = Array.from(new Set(candidates.map((c) => c.courseId)));

  await prisma.$transaction(async (tx) => {
    await tx.resource.updateMany({
      where: { id: { in: approvedIds } },
      data: { status: "PUBLISHED", publishedAt: now },
    });

    await tx.course.updateMany({
      where: { id: { in: courseIds }, isApproved: false },
      data: { isApproved: true },
    });

    await tx.reviewRecord.createMany({
      data: approvedIds.map((rid) => ({
        resourceId: rid,
        stage: "HUMAN" as const,
        reviewerId: auth.user.id,
        decision: "PASS" as const,
        comment: "AI 高置信绿灯（≥90%）批量审核通过",
      })),
    });

    const bonusByUploader = new Map<string, { count: number; currentBonus: number }>();
    for (const c of candidates) {
      const prev = bonusByUploader.get(c.uploaderId);
      bonusByUploader.set(c.uploaderId, {
        count: (prev?.count ?? 0) + 1,
        currentBonus: c.uploader.dailyDownloadBonus,
      });
    }

    for (const [uploaderId, info] of bonusByUploader.entries()) {
      await tx.user.update({
        where: { id: uploaderId },
        data: {
          contributionScore: { increment: info.count * 10 },
          dailyDownloadBonus: Math.min(10, info.currentBonus + info.count),
        },
      });
    }
  });

  revalidateTag("catalog");

  return NextResponse.json({
    approvedCount: approvedIds.length,
    skippedCount: requestedIds
      ? Math.max(0, requestedIds.length - approvedIds.length)
      : 0,
    approvedIds,
  });
}
