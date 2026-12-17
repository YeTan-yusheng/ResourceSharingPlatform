import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const CODE_RE = /^[a-z0-9-]{2,40}$/;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.major.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "专业不存在" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as {
    collegeId?: unknown;
    campusId?: unknown;
    code?: unknown;
    name?: unknown;
    sortOrder?: unknown;
  } | null;

  const collegeId =
    typeof body?.collegeId === "string"
      ? body.collegeId.trim()
      : existing.collegeId;
  const campusId =
    body?.campusId === null
      ? null
      : typeof body?.campusId === "string"
        ? body.campusId.trim() || null
        : existing.campusId;
  const code =
    typeof body?.code === "string"
      ? body.code.trim().toLowerCase()
      : existing.code;
  const name =
    typeof body?.name === "string" ? body.name.trim() : existing.name;
  const sortOrder =
    typeof body?.sortOrder === "number" && Number.isInteger(body.sortOrder)
      ? body.sortOrder
      : existing.sortOrder;

  if (!collegeId || !CODE_RE.test(code) || !name || name.length > 60) {
    return NextResponse.json({ error: "专业参数不合法" }, { status: 400 });
  }

  try {
    const major = await prisma.major.update({
      where: { id },
      data: { collegeId, campusId, code, name, sortOrder },
    });
    revalidateTag("catalog");
    return NextResponse.json({ major });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "同校内专业代码已被占用" }, { status: 409 });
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
  const existing = await prisma.major.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "专业不存在" }, { status: 404 });
  }

  await prisma.major.delete({ where: { id } });
  revalidateTag("catalog");
  return NextResponse.json({ deletedId: id });
}
