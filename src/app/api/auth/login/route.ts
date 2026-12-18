import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { signSession } from "@/lib/session";
import { setSessionCookie } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      email?: unknown;
      password?: unknown;
    } | null;

    if (!body) {
      return NextResponse.json({ error: "请求体格式无效" }, { status: 400 });
    }

    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "请输入邮箱和密码" },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(request);
    const ipLimit = checkRateLimit(`login:ip:${clientIp}`, {
      limit: 20,
      windowMs: 60_000,
    });
    const acctLimit = checkRateLimit(`login:acct:${clientIp}:${email}`, {
      limit: 8,
      windowMs: 60_000,
    });
    if (!ipLimit.allowed || !acctLimit.allowed) {
      const retryAfter = !acctLimit.allowed
        ? acctLimit.retryAfterSec
        : !ipLimit.allowed
          ? ipLimit.retryAfterSec
          : 60;
      return NextResponse.json(
        { error: "登录尝试过于频繁，请稍后再试" },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "该账号已被禁用，请联系管理员" },
        { status: 403 }
      );
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
    }

    const token = await signSession({
      userId: user.id,
      email: user.email,
      role: user.role,
    });
    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        studentId: user.studentId,
        role: user.role,
        schoolId: user.schoolId,
        campusId: user.campusId,
        majorId: user.majorId,
        dailyDownloadBonus: user.dailyDownloadBonus,
        contributionScore: user.contributionScore,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("[auth/login] error:", error);
    return NextResponse.json({ error: "登录失败，请稍后重试" }, { status: 500 });
  }
}
