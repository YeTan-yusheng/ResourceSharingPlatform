import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const COURSE_CODE_RE = /^[A-Za-z0-9_-]{2,32}$/;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.course.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "课程不存在" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as {
    campusId?: unknown;
    code?: unknown;
    name?: unknown;
    aliases?: unknown;
    isPublicBase?: unknown;
    isApproved?: unknown;
    credits?: unknown;
    description?: unknown;
    majorIds?: unknown;
  } | null;

  const isPublicBase =
    typeof body?.isPublicBase === "boolean"
      ? body.isPublicBase
      : existing.isPublicBase;
  const campusId = isPublicBase
    ? null
    : body?.campusId === null
      ? null
      : typeof body?.campusId === "string"
        ? body.campusId.trim() || null
        : existing.campusId;
  const code =
    typeof body?.code === "string"
      ? body.code.trim().toUpperCase()
      : existing.code;
  const name =
    typeof body?.name === "string" ? body.name.trim() : existing.name;
  const aliases = Array.isArray(body?.aliases)
    ? Array.from(
        new Set(
          body.aliases
            .filter((v): v is string => typeof v === "string")
            .map((v) => v.trim())
            .filter(Boolean)
        )
      ).slice(0, 12)
    : existing.aliases;
  const isApproved =
    typeof body?.isApproved === "boolean"
      ? body.isApproved
      : existing.isApproved;
  const credits =
    body?.credits === null
      ? null
      : typeof body?.credits === "number" && Number.isFinite(body.credits)
        ? body.credits
        : existing.credits;
  const description =
    body?.description === null
      ? null
      : typeof body?.description === "string"
        ? body.description.trim().slice(0, 300) || null
        : existing.description;

  const majorIds = Array.isArray(body?.majorIds)
    ? body.majorIds.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    : null;

  if (!COURSE_CODE_RE.test(code) || !name || name.length > 80) {
    return NextResponse.json({ error: "课程代码或名称不合法" }, { status: 400 });
  }

  try {
    const course = await prisma.$transaction(async (tx) => {
      const updated = await tx.course.update({
        where: { id },
        data: {
          campusId,
          code,
          name,
          aliases,
          isPublicBase,
          isApproved,
          credits,
          description,
        },
      });
      if (majorIds !== null) {
        await tx.courseMajor.deleteMany({ where: { courseId: id } });
        if (majorIds.length > 0) {
          await tx.courseMajor.createMany({
            data: majorIds.map((majorId) => ({ courseId: id, majorId })),
            skipDuplicates: true,
          });
        }
      }
      return updated;
    });
    revalidateTag("catalog");
    return NextResponse.json({ course });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "同校内课程代码已被占用" }, { status: 409 });
    }
    throw err;
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const course = await prisma.course.findUnique({
    where: { id },
    include: { _count: { select: { resources: true } } },
  });
  if (!course) {
    return NextResponse.json({ error: "课程不存在" }, { status: 404 });
  }
  if (course._count.resources > 0) {
    return NextResponse.json(
      {
        error: `该课程下仍关联 ${course._count.resources} 份资料，不可直接删除`,
      },
      { status: 400 }
    );
  }

  await prisma.course.delete({ where: { id } });
  revalidateTag("catalog");
  return NextResponse.json({ deletedId: id });
}
