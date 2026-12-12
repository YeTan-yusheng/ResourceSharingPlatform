import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ALLOWED_ANNOTATION_COLORS = [
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#ec4899",
  "#8b5cf6",
] as const;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ annotationId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { annotationId } = await context.params;
  const existing = await prisma.resourceAnnotation.findFirst({
    where: { id: annotationId, userId: user.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "批注不存在或无权修改" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "请求体格式无效" }, { status: 400 });
  }

  const updateData: { content?: string; color?: string } = {};

  if (body.content !== undefined) {
    if (typeof body.content !== "string") {
      return NextResponse.json({ error: "批注内容格式错误" }, { status: 400 });
    }
    const trimmed = body.content.trim();
    if (trimmed.length > 2000) {
      return NextResponse.json(
        { error: "批注内容不能超过 2000 字" },
        { status: 400 }
      );
    }
    if (existing.type === "PIN" && !trimmed) {
      return NextResponse.json(
        { error: "图钉批注内容不能为空" },
        { status: 400 }
      );
    }
    updateData.content = trimmed;
  }

  if (body.color !== undefined) {
    if (
      typeof body.color !== "string" ||
      !(ALLOWED_ANNOTATION_COLORS as readonly string[]).includes(body.color)
    ) {
      return NextResponse.json({ error: "不支持的批注颜色" }, { status: 400 });
    }
    updateData.color = body.color;
  }

  const annotation = await prisma.resourceAnnotation.update({
    where: { id: existing.id },
    data: updateData,
  });

  return NextResponse.json({ annotation });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ annotationId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { annotationId } = await context.params;
  const deleted = await prisma.resourceAnnotation.deleteMany({
    where: { id: annotationId, userId: user.id },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "批注不存在或无权删除" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
