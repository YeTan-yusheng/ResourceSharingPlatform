import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { signSession } from "@/lib/session";
import { setSessionCookie } from "@/lib/auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      email?: unknown;
      password?: unknown;
      nickname?: unknown;
      studentId?: unknown;
      schoolId?: unknown;
      campusId?: unknown;
      majorId?: unknown;
    } | null;

    if (!body) {
      return NextResponse.json({ error: "请求体格式无效" }, { status: 400 });
    }

    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const rawNickname =
      typeof body.nickname === "string" ? body.nickname.trim() : "";
    const rawStudentId =
      typeof body.studentId === "string" ? body.studentId.trim() : "";
    const schoolId =
      typeof body.schoolId === "string" && body.schoolId.trim()
        ? body.schoolId.trim()
        : null;
    const campusId =
      typeof body.campusId === "string" && body.campusId.trim()
        ? body.campusId.trim()
        : null;
    const majorId =
      typeof body.majorId === "string" && body.majorId.trim()
        ? body.majorId.trim()
        : null;

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "请输入有效的邮箱地址" }, { status: 400 });
    }
    if (password.length < 8 || password.length > 72) {
      return NextResponse.json(
        { error: "密码长度需在 8 到 72 位之间" },
        { status: 400 }
      );
    }
    if (rawNickname.length > 32) {
      return NextResponse.json(
        { error: "昵称长度不能超过 32 个字符" },
        { status: 400 }
      );
    }
    if (rawStudentId.length > 32) {
      return NextResponse.json(
        { error: "学号长度不能超过 32 个字符" },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(request);
    const regLimit = checkRateLimit(`register:ip:${clientIp}`, {
      limit: 10,
      windowMs: 10 * 60_000,
    });
    if (!regLimit.allowed) {
      return NextResponse.json(
        { error: "注册操作过于频繁，请稍后再试" },
        { status: 429, headers: { "Retry-After": String(regLimit.retryAfterSec) } }
      );
    }

    if (process.env.AUTH_REQUIRE_EMAIL_VERIFY === "true") {
      return NextResponse.json(
        { error: "当前已开启邮箱验证码校验，请先完成邮箱验证" },
        { status: 400 }
      );
    }

    if (process.env.AUTH_REQUIRE_EMAIL_DOMAIN === "true") {
      const targetSchool = schoolId
        ? await prisma.school.findUnique({ where: { id: schoolId } })
        : await prisma.school.findFirst({ where: { isActive: true } });
      if (targetSchool?.emailDomain) {
        const domain = email.split("@")[1];
        if (domain !== targetSchool.emailDomain.toLowerCase()) {
          return NextResponse.json(
            {
              error: `当前仅开放 ${targetSchool.name} 邮箱（@${targetSchool.emailDomain}）注册`,
            },
            { status: 400 }
          );
        }
      }
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "该邮箱已注册" }, { status: 409 });
    }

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

    const nickname = rawNickname || email.split("@")[0].slice(0, 32) || "同学";
    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        nickname,
        studentId: rawStudentId || null,
        role: "USER",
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
        createdAt: true,
      },
    });

    const token = await signSession({
      userId: user.id,
      email: user.email,
      role: user.role,
    });
    await setSessionCookie(token);

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error("[auth/register] error:", error);
    return NextResponse.json({ error: "注册失败，请稍后重试" }, { status: 500 });
  }
}
