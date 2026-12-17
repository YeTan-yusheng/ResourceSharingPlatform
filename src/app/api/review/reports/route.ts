import { NextRequest, NextResponse } from "next/server";
import type { Prisma, ReportStatus } from "@prisma/client";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_STATUS = new Set<ReportStatus>(["PENDING", "RESOLVED", "DISMISSED"]);

export async function GET(request: NextRequest) {
  const auth = await requireApiRole(["ADMIN", "SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = request.nextUrl;
  const statusParam = (searchParams.get("status") || "PENDING").toUpperCase();
  const q = (searchParams.get("q") || "").trim();

  const andClauses: Prisma.ReportWhereInput[] = [];
  if (VALID_STATUS.has(statusParam as ReportStatus)) {
    andClauses.push({ status: statusParam as ReportStatus });
  }
  if (q) {
    andClauses.push({
      OR: [
        { reason: { contains: q, mode: "insensitive" } },
        { detail: { contains: q, mode: "insensitive" } },
        { resource: { title: { contains: q, mode: "insensitive" } } },
        { reporter: { nickname: { contains: q, mode: "insensitive" } } },
      ],
    });
  }

  const reportWhere: Prisma.ReportWhereInput =
    andClauses.length > 0 ? { AND: andClauses } : {};

  const takedownWhere: Prisma.ResourceWhereInput = {
    status: "TAKEDOWN",
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { course: { name: { contains: q, mode: "insensitive" } } },
            { uploader: { nickname: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [
    reports,
    takedownResources,
    pendingCount,
    resolvedCount,
    dismissedCount,
    takedownCount,
  ] = await Promise.all([
    prisma.report.findMany({
      where: reportWhere,
      orderBy: [{ createdAt: "desc" }],
      take: 80,
      include: {
        resource: {
          select: {
            id: true,
            title: true,
            status: true,
            fileExt: true,
            academicYear: true,
            course: { select: { id: true, name: true } },
            uploader: { select: { id: true, nickname: true, email: true } },
          },
        },
        reporter: { select: { id: true, nickname: true, email: true } },
        handler: { select: { id: true, nickname: true } },
      },
    }),
    prisma.resource.findMany({
      where: takedownWhere,
      orderBy: [{ updatedAt: "desc" }],
      take: 60,
      select: {
        id: true,
        title: true,
        status: true,
        fileExt: true,
        academicYear: true,
        updatedAt: true,
        course: { select: { id: true, name: true } },
        uploader: { select: { id: true, nickname: true, email: true } },
        reviews: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            comment: true,
            createdAt: true,
            reviewer: { select: { nickname: true } },
          },
        },
      },
    }),
    prisma.report.count({ where: { status: "PENDING" } }),
    prisma.report.count({ where: { status: "RESOLVED" } }),
    prisma.report.count({ where: { status: "DISMISSED" } }),
    prisma.resource.count({ where: { status: "TAKEDOWN" } }),
  ]);

  return NextResponse.json({
    reports,
    takedownResources,
    counts: {
      pending: pendingCount,
      resolved: resolvedCount,
      dismissed: dismissedCount,
      takedown: takedownCount,
    },
  });
}
