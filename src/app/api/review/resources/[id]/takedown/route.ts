import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["ADMIN", "SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const { id: resourceId } = await context.params;
  if (!resourceId) {
    return NextResponse.json({ error: "缺少资料 ID" }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as {
    action?: unknown;
    comment?: unknown;
  } | null;

  const action = body?.action;
  if (action !== "TAKEDOWN" && action !== "RESTORE") {
    return NextResponse.json(
      { error: "操作无效，仅支持 TAKEDOWN 或 RESTORE" },
      { status: 400 }
    );
  }

  const comment =
    typeof body?.comment === "string"
      ? body.comment.trim().slice(0, 400)
      : "";

  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
    select: { id: true, status: true, publishedAt: true },
  });
  if (!resource) {
    return NextResponse.json({ error: "资料不存在" }, { status: 404 });
  }

  if (action === "TAKEDOWN") {
    if (resource.status === "TAKEDOWN") {
      return NextResponse.json(
        { error: "该资料已处于下架状态" },
        { status: 400 }
      );
    }
    const noteText = comment || "管理员核查后主动下架处理";

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.resource.update({
        where: { id: resourceId },
        data: { status: "TAKEDOWN" },
        select: { id: true, status: true },
      });

      await tx.report.updateMany({
        where: { resourceId, status: "PENDING" },
        data: {
          status: "RESOLVED",
          handlerId: auth.user.id,
          handleNote: noteText,
        },
      });

      await tx.reviewRecord.create({
        data: {
          resourceId,
          stage: "HUMAN",
          reviewerId: auth.user.id,
          decision: "REJECT",
          comment: `[主动下架] ${noteText}`,
        },
      });

      return res;
    });

    revalidateTag("catalog");
    return NextResponse.json({ resource: updated });
  }

  if (resource.status !== "TAKEDOWN") {
    return NextResponse.json(
      { error: "仅已下架状态的资料支持申诉恢复上架" },
      { status: 400 }
    );
  }

  const noteText = comment || "经复核申诉通过，恢复公开发布";
  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.resource.update({
      where: { id: resourceId },
      data: {
        status: "PUBLISHED",
        publishedAt: resource.publishedAt ?? new Date(),
      },
      select: { id: true, status: true },
    });

    await tx.reviewRecord.create({
      data: {
        resourceId,
        stage: "HUMAN",
        reviewerId: auth.user.id,
        decision: "PASS",
        comment: `[申诉恢复] ${noteText}`,
      },
    });

    return res;
  });

  revalidateTag("catalog");
  return NextResponse.json({ resource: updated });
}
