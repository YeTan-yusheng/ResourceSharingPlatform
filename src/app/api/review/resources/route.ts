import { NextRequest, NextResponse } from "next/server";
import type { AiRiskLevel, Prisma } from "@prisma/client";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAiRuntimeStatus } from "@/lib/site-config";

const VALID_RISKS = new Set<string>(["LOW", "MEDIUM", "HIGH"]);

export async function GET(request: NextRequest) {
  const auth = await requireApiRole(["ADMIN", "SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = request.nextUrl;
  const statusParam = (searchParams.get("status") || "PENDING").toUpperCase();
  const riskParam = (searchParams.get("risk") || "ALL").toUpperCase();
  const q = (searchParams.get("q") || "").trim();

  const andClauses: Prisma.ResourceWhereInput[] = [];

  if (statusParam === "PENDING") {
    andClauses.push({ status: { in: ["PENDING", "AI_REVIEWING"] } });
  } else if (statusParam === "PUBLISHED" || statusParam === "REJECTED") {
    andClauses.push({ status: statusParam });
  }

  if (riskParam === "NONE") {
    andClauses.push({ aiRiskLevel: null });
  } else if (VALID_RISKS.has(riskParam)) {
    andClauses.push({ aiRiskLevel: riskParam as AiRiskLevel });
  }

  if (q) {
    andClauses.push({
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { originalFileName: { contains: q, mode: "insensitive" } },
        { course: { name: { contains: q, mode: "insensitive" } } },
        { uploader: { nickname: { contains: q, mode: "insensitive" } } },
      ],
    });
  }

  const where: Prisma.ResourceWhereInput =
    andClauses.length > 0 ? { AND: andClauses } : {};

  const [
    resources,
    pendingCount,
    publishedCount,
    rejectedCount,
    highConfidenceGreenCount,
    aiStatus,
    courses,
  ] = await Promise.all([
    prisma.resource.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      take: 60,
      select: {
        id: true,
        title: true,
        description: true,
        aiSummary: true,
        academicYear: true,
        semester: true,
        resourceType: true,
        answerType: true,
        paperType: true,
        examMode: true,
        originalFileName: true,
        fileExt: true,
        fileSize: true,
        pageCount: true,
        previewPdfKey: true,
        status: true,
        aiRiskLevel: true,
        aiConfidence: true,
        createdAt: true,
        publishedAt: true,
        school: { select: { id: true, name: true } },
        campus: { select: { id: true, name: true } },
        course: {
          select: {
            id: true,
            code: true,
            name: true,
            aliases: true,
            isApproved: true,
          },
        },
        uploader: {
          select: { id: true, nickname: true, email: true },
        },
        reviews: {
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            stage: true,
            decision: true,
            aiModel: true,
            aiRiskLevel: true,
            aiConfidence: true,
            aiReportJson: true,
            comment: true,
            createdAt: true,
            reviewer: { select: { id: true, nickname: true } },
          },
        },
      },
    }),
    prisma.resource.count({
      where: { status: { in: ["PENDING", "AI_REVIEWING"] } },
    }),
    prisma.resource.count({ where: { status: "PUBLISHED" } }),
    prisma.resource.count({ where: { status: "REJECTED" } }),
    prisma.resource.count({
      where: {
        status: "PENDING",
        aiRiskLevel: "LOW",
        aiConfidence: { gte: 90 },
      },
    }),
    getAiRuntimeStatus(),
    prisma.course.findMany({
      orderBy: [{ isPublicBase: "desc" }, { name: "asc" }],
      select: { id: true, code: true, name: true, isApproved: true },
    }),
  ]);

  return NextResponse.json({
    resources,
    counts: {
      pending: pendingCount,
      published: publishedCount,
      rejected: rejectedCount,
      highConfidenceGreenCount,
    },
    aiStatus,
    courses,
  });
}
