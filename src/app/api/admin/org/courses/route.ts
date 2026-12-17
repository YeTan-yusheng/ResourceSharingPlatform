import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const COURSE_CODE_RE = /^[A-Za-z0-9_-]{2,32}$/;

function normalizeAliases(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return Array.from(
    new Set(
      input
        .filter((v): v is string => typeof v === "string")
        .map((v) => v.trim())
        .filter(Boolean)
    )
  ).slice(0, 12);
}

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    schoolId?: unknown;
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

  const schoolId = typeof body?.schoolId === "string" ? body.schoolId.trim() : "";
  const campusId =
    typeof body?.campusId === "string" ? body.campusId.trim() || null : null;
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const aliases = normalizeAliases(body?.aliases);
  const isPublicBase =
    typeof body?.isPublicBase === "boolean" ? body.isPublicBase : false;
  const isApproved =
    typeof body?.isApproved === "boolean" ? body.isApproved : true;
  const credits =
    typeof body?.credits === "number" && Number.isFinite(body.credits)
      ? body.credits
      : null;
  const description =
    typeof body?.description === "string"
      ? body.description.trim().slice(0, 300) || null
      : null;
  const majorIds = Array.isArray(body?.majorIds)
    ? body.majorIds.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    : [];

  if (!schoolId || !COURSE_CODE_RE.test(code) || !name || name.length > 80) {
    return NextResponse.json(
      { error: "请填写有效的所属学校、课程代码(2~32位字母数字)与课程名称" },
      { status: 400 }
    );
  }

  try {
    const course = await prisma.$transaction(async (tx) => {
      const created = await tx.course.create({
        data: {
          schoolId,
          campusId: isPublicBase ? null : campusId,
          code,
          name,
          aliases,
          isPublicBase,
          isApproved,
          credits,
          description,
        },
      });
      if (majorIds.length > 0) {
        await tx.courseMajor.createMany({
          data: majorIds.map((majorId) => ({ courseId: created.id, majorId })),
          skipDuplicates: true,
        });
      }
      return created;
    });
    revalidateTag("catalog");
    return NextResponse.json({ course }, { status: 201 });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "同校内课程代码已存在" }, { status: 409 });
    }
    throw err;
  }
}
