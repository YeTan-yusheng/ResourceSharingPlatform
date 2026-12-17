import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const CODE_RE = /^[a-z0-9-]{2,32}$/;

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    schoolId?: unknown;
    code?: unknown;
    name?: unknown;
    isDefault?: unknown;
    sortOrder?: unknown;
  } | null;

  const schoolId = typeof body?.schoolId === "string" ? body.schoolId.trim() : "";
  const code = typeof body?.code === "string" ? body.code.trim().toLowerCase() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const isDefault = typeof body?.isDefault === "boolean" ? body.isDefault : false;
  const sortOrder =
    typeof body?.sortOrder === "number" && Number.isInteger(body.sortOrder)
      ? body.sortOrder
      : 0;

  if (!schoolId) {
    return NextResponse.json({ error: "请指定所属学校" }, { status: 400 });
  }
  if (!CODE_RE.test(code)) {
    return NextResponse.json(
      { error: "校区代码需为 2~32 位小写字母、数字或连字符" },
      { status: 400 }
    );
  }
  if (!name || name.length > 40) {
    return NextResponse.json({ error: "请填写 1~40 字的校区名称" }, { status: 400 });
  }

  try {
    const campus = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.campus.updateMany({
          where: { schoolId },
          data: { isDefault: false },
        });
      }
      return tx.campus.create({
        data: { schoolId, code, name, isDefault, sortOrder },
      });
    });
    revalidateTag("catalog");
    return NextResponse.json({ campus }, { status: 201 });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "同校内校区代码已存在" }, { status: 409 });
    }
    throw err;
  }
}
