import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const CODE_RE = /^[a-z0-9-]{2,32}$/;

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    code?: unknown;
    name?: unknown;
    shortName?: unknown;
    emailDomain?: unknown;
    isActive?: unknown;
    sortOrder?: unknown;
  } | null;

  const code = typeof body?.code === "string" ? body.code.trim().toLowerCase() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const shortName =
    typeof body?.shortName === "string" ? body.shortName.trim() : "";
  const emailDomain =
    typeof body?.emailDomain === "string"
      ? body.emailDomain.trim().toLowerCase() || null
      : null;
  const isActive = typeof body?.isActive === "boolean" ? body.isActive : true;
  const sortOrder =
    typeof body?.sortOrder === "number" && Number.isInteger(body.sortOrder)
      ? body.sortOrder
      : 0;

  if (!CODE_RE.test(code)) {
    return NextResponse.json(
      { error: "学校代码需为 2~32 位小写字母、数字或连字符" },
      { status: 400 }
    );
  }
  if (!name || name.length > 60) {
    return NextResponse.json(
      { error: "请填写 1~60 字的学校全称" },
      { status: 400 }
    );
  }
  if (!shortName || shortName.length > 24) {
    return NextResponse.json(
      { error: "请填写 1~24 字的学校简称" },
      { status: 400 }
    );
  }

  try {
    const school = await prisma.school.create({
      data: { code, name, shortName, emailDomain, isActive, sortOrder },
    });
    revalidateTag("catalog");
    return NextResponse.json({ school }, { status: 201 });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "学校代码已存在" }, { status: 409 });
    }
    throw err;
  }
}
