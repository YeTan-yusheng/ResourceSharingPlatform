import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getUserDailyQuota } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  if (request.nextUrl.searchParams.get("lite") === "1") {
    return NextResponse.json({ user });
  }

  const quota = await getUserDailyQuota(
    user.id,
    user.role,
    user.dailyDownloadBonus
  );
  return NextResponse.json({ user, quota });
}

export async function PATCH(request: NextRequest) {
  const current = await getCurrentUser();
  if (!current) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    nickname?: unknown;
    studentId?: unknown;
    schoolId?: unknown;
    campusId?: unknown;
    majorId?: unknown;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "请求体格式无效" }, { status: 400 });
  }

  const nickname =
    typeof body.nickname === "string" ? body.nickname.trim() : current.nickname;
  if (!nickname || nickname.length > 32) {
    return NextResponse.json(
      { error: "昵称不能为空且不能超过 32 个字符" },
      { status: 400 }
    );
  }

  const studentId =
    body.studentId === null
      ? null
      : typeof body.studentId === "string"
        ? body.studentId.trim() || null
        : current.studentId;
  if (studentId && studentId.length > 32) {
    return NextResponse.json(
      { error: "学号不能超过 32 个字符" },
      { status: 400 }
    );
  }

  const schoolId =
    body.schoolId === null
      ? null
      : typeof body.schoolId === "string"
        ? body.schoolId.trim() || null
        : current.schoolId;
  const campusId =
    body.campusId === null
      ? null
      : typeof body.campusId === "string"
        ? body.campusId.trim() || null
        : current.campusId;
  const majorId =
    body.majorId === null
      ? null
      : typeof body.majorId === "string"
        ? body.majorId.trim() || null
        : current.majorId;

  if (schoolId) {
    const school = await prisma.school.findUnique({ where: { id: schoolId } });
    if (!school) {
      return NextResponse.json({ error: "所选学校不存在" }, { status: 400 });
    }
  }
  if (campusId) {
    const campus = await prisma.campus.findUnique({ where: { id: campusId } });
    if (!campus || (schoolId && campus.schoolId !== schoolId)) {
      return NextResponse.json({ error: "所选校区无效" }, { status: 400 });
    }
  }
  if (majorId) {
    const major = await prisma.major.findUnique({ where: { id: majorId } });
    if (!major || (schoolId && major.schoolId !== schoolId)) {
      return NextResponse.json({ error: "所选专业无效" }, { status: 400 });
    }
  }

  const updated = await prisma.user.update({
    where: { id: current.id },
    data: {
      nickname,
      studentId,
      schoolId,
      campusId,
      majorId,
    },
    select: {
      id: true,
      email: true,
      nickname: true,
      studentId: true,
      role: true,
      schoolId: true,
      campusId: true,
      majorId: true,
      dailyDownloadBonus: true,
      contributionScore: true,
      isActive: true,
      createdAt: true,
      school: { select: { id: true, code: true, name: true } },
      campus: { select: { id: true, code: true, name: true } },
      major: { select: { id: true, code: true, name: true } },
    },
  });

  return NextResponse.json({ user: updated });
}
