import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ noteId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { noteId } = await context.params;
  const existing = await prisma.resourceNote.findFirst({
    where: { id: noteId, userId: user.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "笔记不存在或无权修改" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "请求体格式无效" }, { status: 400 });
  }

  const updateData: {
    title?: string | null;
    pageNumber?: number | null;
    content?: string;
  } = {};

  if (body.title !== undefined) {
    if (body.title !== null && typeof body.title !== "string") {
      return NextResponse.json({ error: "标题格式无效" }, { status: 400 });
    }
    const trimmed = typeof body.title === "string" ? body.title.trim() : "";
    if (trimmed.length > 120) {
      return NextResponse.json({ error: "标题不能超过 120 字" }, { status: 400 });
    }
    updateData.title = trimmed || null;
  }

  if (body.pageNumber !== undefined) {
    if (body.pageNumber === null) {
      updateData.pageNumber = null;
    } else if (
      typeof body.pageNumber === "number" &&
      Number.isInteger(body.pageNumber) &&
      body.pageNumber >= 1 &&
      body.pageNumber <= 2000
    ) {
      updateData.pageNumber = body.pageNumber;
    } else {
      return NextResponse.json(
        { error: "关联页码须为 1~2000 的整数" },
        { status: 400 }
      );
    }
  }

  if (body.content !== undefined) {
    if (typeof body.content !== "string") {
      return NextResponse.json({ error: "正文格式无效" }, { status: 400 });
    }
    const trimmed = body.content.trim();
    if (!trimmed || trimmed.length > 20000) {
      return NextResponse.json(
        { error: "笔记正文不能为空且不超过 20000 字" },
        { status: 400 }
      );
    }
    updateData.content = trimmed;
  }

  const note = await prisma.resourceNote.update({
    where: { id: existing.id },
    data: updateData,
  });

  return NextResponse.json({ note });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ noteId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { noteId } = await context.params;
  const deleted = await prisma.resourceNote.deleteMany({
    where: { id: noteId, userId: user.id },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "笔记不存在或无权删除" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
