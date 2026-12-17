import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const CODE_RE = /^[a-z0-9-]{2,32}$/;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.college.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "学院不存在" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as {
    code?: unknown;
    name?: unknown;
    isPublicBase?: unknown;
    sortOrder?: unknown;
  } | null;

  const code =
    typeof body?.code === "string"
      ? body.code.trim().toLowerCase()
      : existing.code;
  const name =
    typeof body?.name === "string" ? body.name.trim() : existing.name;
  const isPublicBase =
    typeof body?.isPublicBase === "boolean"
      ? body.isPublicBase
      : existing.isPublicBase;
  const sortOrder =
    typeof body?.sortOrder === "number" && Number.isInteger(body.sortOrder)
      ? body.sortOrder
      : existing.sortOrder;

  if (!CODE_RE.test(code) || !name || name.length > 60) {
    return NextResponse.json({ error: "学院代码或名称不合法" }, { status: 400 });
  }

  try {
    const college = await prisma.college.update({
      where: { id },
      data: { code, name, isPublicBase, sortOrder },
    });
    revalidateTag("catalog");
    return NextResponse.json({ college });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "同校内学院代码已被占用" }, { status: 409 });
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
  const college = await prisma.college.findUnique({
    where: { id },
    include: { _count: { select: { majors: true } } },
  });
  if (!college) {
    return NextResponse.json({ error: "学院不存在" }, { status: 404 });
  }
  if (college._count.majors > 0) {
    return NextResponse.json(
      { error: `该学院下仍有 ${college._count.majors} 个专业，请先删除或迁移专业` },
      { status: 400 }
    );
  }

  await prisma.college.delete({ where: { id } });
  revalidateTag("catalog");
  return NextResponse.json({ deletedId: id });
}
