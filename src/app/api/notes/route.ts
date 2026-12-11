import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const q = searchParams.get("q")?.trim() || "";
  const courseId = searchParams.get("courseId")?.trim() || "";
  const resourceId = searchParams.get("resourceId")?.trim() || "";

  const resourceFilter: Record<string, unknown> = {};
  if (courseId) resourceFilter.courseId = courseId;

  const [notes, annotations] = await Promise.all([
    prisma.resourceNote.findMany({
      where: {
        userId: user.id,
        ...(resourceId ? { resourceId } : {}),
        ...(courseId ? { resource: resourceFilter } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { content: { contains: q, mode: "insensitive" } },
                { resource: { title: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      orderBy: [{ updatedAt: "desc" }],
      include: {
        resource: {
          select: {
            id: true,
            title: true,
            academicYear: true,
            semester: true,
            resourceType: true,
            course: { select: { id: true, code: true, name: true } },
          },
        },
      },
    }),
    prisma.resourceAnnotation.findMany({
      where: {
        userId: user.id,
        ...(resourceId ? { resourceId } : {}),
        ...(courseId ? { resource: resourceFilter } : {}),
        ...(q
          ? {
              OR: [
                { content: { contains: q, mode: "insensitive" } },
                { selectedText: { contains: q, mode: "insensitive" } },
                { resource: { title: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      orderBy: [{ updatedAt: "desc" }],
      include: {
        resource: {
          select: {
            id: true,
            title: true,
            academicYear: true,
            semester: true,
            resourceType: true,
            course: { select: { id: true, code: true, name: true } },
          },
        },
      },
    }),
  ]);

  const courseMap = new Map<string, { id: string; code: string; name: string }>();
  for (const n of notes) {
    courseMap.set(n.resource.course.id, n.resource.course);
  }
  for (const a of annotations) {
    courseMap.set(a.resource.course.id, a.resource.course);
  }

  return NextResponse.json({
    notes,
    annotations,
    courses: Array.from(courseMap.values()),
  });
}
