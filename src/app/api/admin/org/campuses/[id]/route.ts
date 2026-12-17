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
  const existing = await prisma.campus.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "校区不存在" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as {
    code?: unknown;
    name?: unknown;
    isDefault?: unknown;
    sortOrder?: unknown;
  } | null;

  const code =
    typeof body?.code === "string"
      ? body.code.trim().toLowerCase()
      : existing.code;
  const name =
    typeof body?.name === "string" ? body.name.trim() : existing.name;
  const isDefault =
    typeof body?.isDefault === "boolean" ? body.isDefault : existing.isDefault;
  const sortOrder =
    typeof body?.sortOrder === "number" && Number.isInteger(body.sortOrder)
      ? body.sortOrder
      : existing.sortOrder;

  if (!CODE_RE.test(code) || !name || name.length > 40) {
    return NextResponse.json({ error: "校区代码或名称不合法" }, { status: 400 });
  }

  try {
    const campus = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.campus.updateMany({
          where: { schoolId: existing.schoolId, id: { not: id } },
          data: { isDefault: false },
        });
      }
      return tx.campus.update({
        where: { id },
        data: { code, name, isDefault, sortOrder },
      });
    });
    revalidateTag("catalog");
    return NextResponse.json({ campus });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "同校内校区代码已被占用" }, { status: 409 });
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
  const existing = await prisma.campus.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "校区不存在" }, { status: 404 });
  }

  await prisma.campus.delete({ where: { id } });
  revalidateTag("catalog");
  return NextResponse.json({ deletedId: id });
}
