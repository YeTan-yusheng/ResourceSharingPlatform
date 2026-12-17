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
    isPublicBase?: unknown;
    sortOrder?: unknown;
  } | null;

  const schoolId = typeof body?.schoolId === "string" ? body.schoolId.trim() : "";
  const code = typeof body?.code === "string" ? body.code.trim().toLowerCase() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const isPublicBase =
    typeof body?.isPublicBase === "boolean" ? body.isPublicBase : false;
  const sortOrder =
    typeof body?.sortOrder === "number" && Number.isInteger(body.sortOrder)
      ? body.sortOrder
      : 0;

  if (!schoolId || !CODE_RE.test(code) || !name || name.length > 60) {
    return NextResponse.json(
      { error: "请填写有效的所属学校、2~32位学院代码与学院名称" },
      { status: 400 }
    );
  }

  try {
    const college = await prisma.college.create({
      data: { schoolId, code, name, isPublicBase, sortOrder },
    });
    revalidateTag("catalog");
    return NextResponse.json({ college }, { status: 201 });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "同校内学院代码已存在" }, { status: 409 });
    }
    throw err;
  }
}
