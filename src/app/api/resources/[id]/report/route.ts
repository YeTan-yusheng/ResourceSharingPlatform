import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录后再提交举报" }, { status: 401 });
  }

  const { id: resourceId } = await context.params;
  if (!resourceId) {
    return NextResponse.json({ error: "缺少资料 ID" }, { status: 400 });
  }

  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
    select: { id: true, status: true },
  });
  if (!resource) {
    return NextResponse.json({ error: "资料不存在" }, { status: 404 });
  }
  if (resource.status !== "PUBLISHED") {
    return NextResponse.json(
      { error: "仅已公开发布的资料支持提交举报" },
      { status: 400 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    reason?: unknown;
    detail?: unknown;
  } | null;

  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (reason.length < 2 || reason.length > 60) {
    return NextResponse.json(
      { error: "请选择或填写 2~60 字的举报原因" },
      { status: 400 }
    );
  }

  const detail =
    typeof body?.detail === "string" ? body.detail.trim().slice(0, 500) : "";

  const existing = await prisma.report.findFirst({
    where: {
      resourceId,
      reporterId: user.id,
      status: "PENDING",
    },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      { error: "你已举报过该资料，管理员正在核查中" },
      { status: 409 }
    );
  }

  const report = await prisma.report.create({
    data: {
      resourceId,
      reporterId: user.id,
      reason,
      detail: detail || null,
      status: "PENDING",
    },
    select: {
      id: true,
      resourceId: true,
      reason: true,
      detail: true,
      status: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ report }, { status: 201 });
}
