import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const rows = await prisma.resource.findMany({
    where: { uploaderId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      academicYear: true,
      semester: true,
      resourceType: true,
      answerType: true,
      fileExt: true,
      fileSize: true,
      pageCount: true,
      previewPdfKey: true,
      status: true,
      createdAt: true,
      course: { select: { id: true, name: true, code: true, isApproved: true } },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { stage: true, decision: true, comment: true, createdAt: true },
      },
    },
  });

  return NextResponse.json({
    items: rows.map((r) => ({
      id: r.id,
      title: r.title,
      academicYear: r.academicYear,
      semester: r.semester,
      resourceType: r.resourceType,
      answerType: r.answerType,
      fileExt: r.fileExt,
      fileSize: r.fileSize,
      pageCount: r.pageCount,
      previewReady: Boolean(r.previewPdfKey) || r.fileExt === "md",
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      course: r.course,
      latestReview: r.reviews[0] ?? null,
    })),
  });
}
