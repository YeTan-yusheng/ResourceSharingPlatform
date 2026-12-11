import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessResource } from "@/lib/resource-access";

export const ALLOWED_ANNOTATION_COLORS = [
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#ec4899",
  "#8b5cf6",
] as const;

interface NormalizedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function validateRects(input: unknown): NormalizedRect[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > 60) {
    return null;
  }

  const rects: NormalizedRect[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") return null;
    const { x, y, w, h } = item as Record<string, unknown>;
    if (
      typeof x !== "number" ||
      typeof y !== "number" ||
      typeof w !== "number" ||
      typeof h !== "number" ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(w) ||
      !Number.isFinite(h)
    ) {
      return null;
    }
    if (
      x < 0 ||
      y < 0 ||
      x > 1 ||
      y > 1 ||
      w <= 0 ||
      h <= 0 ||
      x + w > 1.02 ||
      y + h > 1.02
    ) {
      return null;
    }
    rects.push({ x, y, w, h });
  }
  return rects;
}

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

  const annotations = await prisma.resourceAnnotation.findMany({
    where: { resourceId: id, userId: user.id },
    orderBy: [{ pageNumber: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({ annotations });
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

  const type = body.type;
  if (type !== "HIGHLIGHT" && type !== "PIN") {
    return NextResponse.json({ error: "批注类型无效" }, { status: 400 });
  }

  const pageNumber = body.pageNumber;
  if (
    typeof pageNumber !== "number" ||
    !Number.isInteger(pageNumber) ||
    pageNumber < 1 ||
    pageNumber > 2000
  ) {
    return NextResponse.json({ error: "页码必须为 1~2000 的整数" }, { status: 400 });
  }

  const rawColor =
    typeof body.color === "string" && body.color.trim()
      ? body.color.trim()
      : "#f59e0b";
  if (
    !(ALLOWED_ANNOTATION_COLORS as readonly string[]).includes(rawColor)
  ) {
    return NextResponse.json({ error: "不支持的批注颜色" }, { status: 400 });
  }

  const content =
    typeof body.content === "string" ? body.content.trim() : "";
  if (content.length > 2000) {
    return NextResponse.json({ error: "批注内容不能超过 2000 字" }, { status: 400 });
  }

  if (type === "HIGHLIGHT") {
    const selectedText =
      typeof body.selectedText === "string" ? body.selectedText.trim() : "";
    if (!selectedText || selectedText.length > 2000) {
      return NextResponse.json(
        { error: "划词文本不能为空且不超过 2000 字" },
        { status: 400 }
      );
    }

    const rects = validateRects(body.rectsJson);
    if (!rects) {
      return NextResponse.json(
        { error: "高亮选区坐标无效" },
        { status: 400 }
      );
    }

    const annotation = await prisma.resourceAnnotation.create({
      data: {
        resourceId: id,
        userId: user.id,
        pageNumber,
        type: "HIGHLIGHT",
        selectedText,
        rectsJson: rects as unknown as object[],
        color: rawColor,
        content,
      },
    });

    return NextResponse.json({ annotation }, { status: 201 });
  }

  const posX = body.posX;
  const posY = body.posY;
  if (
    typeof posX !== "number" ||
    typeof posY !== "number" ||
    !Number.isFinite(posX) ||
    !Number.isFinite(posY) ||
    posX < 0 ||
    posX > 1 ||
    posY < 0 ||
    posY > 1
  ) {
    return NextResponse.json(
      { error: "图钉归一化坐标必须在 0~1 范围内" },
      { status: 400 }
    );
  }

  if (!content) {
    return NextResponse.json(
      { error: "图钉批注内容不能为空" },
      { status: 400 }
    );
  }

  const annotation = await prisma.resourceAnnotation.create({
    data: {
      resourceId: id,
      userId: user.id,
      pageNumber,
      type: "PIN",
      posX,
      posY,
      color: rawColor,
      content,
    },
  });

  return NextResponse.json({ annotation }, { status: 201 });
}
