import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "缺少用户 ID" }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as {
    role?: unknown;
  } | null;

  if (!body || (body.role !== "USER" && body.role !== "ADMIN")) {
    return NextResponse.json(
      { error: "仅支持将角色设置为 USER（普通用户）或 ADMIN（普通管理员）" },
      { status: 400 }
    );
  }

  if (id === auth.user.id) {
    return NextResponse.json(
      { error: "不能修改当前登录超级管理员自身的角色" },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true },
  });

  if (!target) {
    return NextResponse.json({ error: "用户不存在" }, { status: 404 });
  }

  if (target.role === "SUPER_ADMIN") {
    return NextResponse.json(
      { error: "不允许通过此接口修改超级管理员角色" },
      { status: 403 }
    );
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { role: body.role },
    select: {
      id: true,
      email: true,
      nickname: true,
      studentId: true,
      role: true,
      isActive: true,
    },
  });

  return NextResponse.json({ user: updated });
}
