import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const CODE_RE = /^[a-z0-9-]{2,40}$/;

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    schoolId?: unknown;
    collegeId?: unknown;
    campusId?: unknown;
    code?: unknown;
    name?: unknown;
    sortOrder?: unknown;
  } | null;

  const schoolId = typeof body?.schoolId === "string" ? body.schoolId.trim() : "";
  const collegeId =
    typeof body?.collegeId === "string" ? body.collegeId.trim() : "";
  const campusId =
    typeof body?.campusId === "string" ? body.campusId.trim() || null : null;
  const code = typeof body?.code === "string" ? body.code.trim().toLowerCase() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const sortOrder =
    typeof body?.sortOrder === "number" && Number.isInteger(body.sortOrder)
      ? body.sortOrder
      : 0;

  if (!schoolId || !collegeId || !CODE_RE.test(code) || !name || name.length > 60) {
    return NextResponse.json(
      { error: "请填写有效的所属学校、学院、专业代码(2~40位)与专业名称" },
      { status: 400 }
    );
  }

  try {
    const major = await prisma.major.create({
      data: { schoolId, collegeId, campusId, code, name, sortOrder },
    });
    revalidateTag("catalog");
    return NextResponse.json({ major }, { status: 201 });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "同校内专业代码已存在" }, { status: 409 });
    }
    throw err;
  }
}
