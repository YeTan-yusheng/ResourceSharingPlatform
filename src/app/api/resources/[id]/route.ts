import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "缺少资料 ID" }, { status: 400 });
  }

  const resource = await prisma.resource.findFirst({
    where: { id, status: "PUBLISHED" },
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
      mimeType: true,
      fileSize: true,
      pageCount: true,
      downloadCount: true,
      viewCount: true,
      publishedAt: true,
      createdAt: true,
      school: { select: { id: true, code: true, name: true } },
      campus: { select: { id: true, code: true, name: true } },
      course: {
        select: {
          id: true,
          code: true,
          name: true,
          aliases: true,
          isPublicBase: true,
          credits: true,
          majors: {
            select: {
              major: { select: { id: true, name: true } },
            },
          },
        },
      },
      uploader: { select: { id: true, nickname: true } },
    },
  });

  if (!resource) {
    return NextResponse.json(
      { error: "资料不存在或尚未发布" },
      { status: 404 }
    );
  }

  const related = await prisma.resource.findMany({
    where: {
      courseId: resource.course.id,
      status: "PUBLISHED",
      id: { not: resource.id },
    },
    orderBy: [{ downloadCount: "desc" }, { createdAt: "desc" }],
    take: 4,
    select: {
      id: true,
      title: true,
      academicYear: true,
      semester: true,
      resourceType: true,
      answerType: true,
      downloadCount: true,
      viewCount: true,
    },
  });

  return NextResponse.json({ resource, related });
}
