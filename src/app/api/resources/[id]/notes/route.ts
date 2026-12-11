import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessResource } from "@/lib/resource-access";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { id } = await context.params;
  const resource = await prisma.resource.findUnique({
    where: { id },
    select: { id: true, status: true, uploaderId: true },
  });

  if (!resource || !canAccessResource(resource, user)) {
    return NextResponse.json({ error: "资料不存在或无权访问" }, { status: 404 });
  }

  const notes = await prisma.resourceNote.findMany({
    where: { resourceId: id, userId: user.id },
    orderBy: [{ pageNumber: "asc" }, { updatedAt: "desc" }],
  });

  return NextResponse.json({ notes });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { id } = await context.params;
  const resource = await prisma.resource.findUnique({
    where: { id },
    select: { id: true, status: true, uploaderId: true },
  });

  if (!resource || !canAccessResource(resource, user)) {
    return NextResponse.json({ error: "资料不存在或无权访问" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "请求体格式无效" }, { status: 400 });
  }

  const rawTitle = typeof body.title === "string" ? body.title.trim() : "";
  if (rawTitle.length > 120) {
    return NextResponse.json({ error: "笔记标题不能超过 120 字" }, { status: 400 });
  }

  const content = typeof body.content === "string" ? body.content.trim() : "";
  if (!content || content.length > 20000) {
    return NextResponse.json(
      { error: "笔记正文不能为空且不超过 20000 字" },
      { status: 400 }
    );
  }

  let pageNumber: number | null = null;
  if (body.pageNumber !== undefined && body.pageNumber !== null) {
    if (
      typeof body.pageNumber !== "number" ||
      !Number.isInteger(body.pageNumber) ||
      body.pageNumber < 1 ||
      body.pageNumber > 2000
    ) {
      return NextResponse.json(
        { error: "关联页码须为 1~2000 的整数" },
        { status: 400 }
      );
    }
    pageNumber = body.pageNumber;
  }

  const note = await prisma.resourceNote.create({
    data: {
      resourceId: id,
      userId: user.id,
      title: rawTitle || null,
      pageNumber,
      content,
      isPublic: false,
    },
  });

  return NextResponse.json({ note }, { status: 201 });
}
