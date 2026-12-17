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
  const existing = await prisma.school.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "学校不存在" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as {
    code?: unknown;
    name?: unknown;
    shortName?: unknown;
    emailDomain?: unknown;
    isActive?: unknown;
    sortOrder?: unknown;
  } | null;

  const code =
    typeof body?.code === "string"
      ? body.code.trim().toLowerCase()
      : existing.code;
  const name =
    typeof body?.name === "string" ? body.name.trim() : existing.name;
  const shortName =
    typeof body?.shortName === "string"
      ? body.shortName.trim()
      : existing.shortName;
  const emailDomain =
    body?.emailDomain === null
      ? null
      : typeof body?.emailDomain === "string"
        ? body.emailDomain.trim().toLowerCase() || null
        : existing.emailDomain;
  const isActive =
    typeof body?.isActive === "boolean" ? body.isActive : existing.isActive;
  const sortOrder =
    typeof body?.sortOrder === "number" && Number.isInteger(body.sortOrder)
      ? body.sortOrder
      : existing.sortOrder;

  if (!CODE_RE.test(code)) {
    return NextResponse.json(
      { error: "学校代码需为 2~32 位小写字母、数字或连字符" },
      { status: 400 }
    );
  }
  if (!name || name.length > 60 || !shortName || shortName.length > 24) {
    return NextResponse.json({ error: "学校名称或简称长度不合法" }, { status: 400 });
  }

  try {
    const school = await prisma.school.update({
      where: { id },
      data: { code, name, shortName, emailDomain, isActive, sortOrder },
    });
    revalidateTag("catalog");
    return NextResponse.json({ school });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "学校代码已被占用" }, { status: 409 });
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
  const school = await prisma.school.findUnique({
    where: { id },
    include: { _count: { select: { resources: true, users: true } } },
  });
  if (!school) {
    return NextResponse.json({ error: "学校不存在" }, { status: 404 });
  }

  if (school._count.resources > 0 || school._count.users > 0) {
    return NextResponse.json(
      {
        error: `该学校下仍关联 ${school._count.resources} 份资料、${school._count.users} 名用户，不可直接删除（可改设为停用）`,
      },
      { status: 400 }
    );
  }

  await prisma.school.delete({ where: { id } });
  revalidateTag("catalog");
  return NextResponse.json({ deletedId: id });
}
