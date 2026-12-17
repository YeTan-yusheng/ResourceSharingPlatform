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

  const { id: reportId } = await context.params;
  if (!reportId) {
    return NextResponse.json({ error: "缺少举报 ID" }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as {
    action?: unknown;
    handleNote?: unknown;
  } | null;

  const action = body?.action;
  if (action !== "TAKEDOWN" && action !== "DISMISS") {
    return NextResponse.json(
      { error: "处理动作无效，仅支持 TAKEDOWN 或 DISMISS" },
      { status: 400 }
    );
  }

  const handleNote =
    typeof body?.handleNote === "string"
      ? body.handleNote.trim().slice(0, 400)
      : "";

  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: { resource: { select: { id: true, status: true } } },
  });
  if (!report) {
    return NextResponse.json({ error: "举报记录不存在" }, { status: 404 });
  }

  if (action === "TAKEDOWN") {
    const noteText = handleNote || `核实举报（${report.reason}）并秒级下架`;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.resource.update({
        where: { id: report.resourceId },
        data: { status: "TAKEDOWN" },
      });

      await tx.report.updateMany({
        where: { resourceId: report.resourceId, status: "PENDING" },
        data: {
          status: "RESOLVED",
          handlerId: auth.user.id,
          handleNote: noteText,
        },
      });

      if (report.status !== "PENDING") {
        await tx.report.update({
          where: { id: report.id },
          data: {
            status: "RESOLVED",
            handlerId: auth.user.id,
            handleNote: noteText,
          },
        });
      }

      await tx.reviewRecord.create({
        data: {
          resourceId: report.resourceId,
          stage: "HUMAN",
          reviewerId: auth.user.id,
          decision: "REJECT",
          comment: `[举报下架] ${noteText}`,
        },
      });

      return tx.report.findUnique({ where: { id: report.id } });
    });

    revalidateTag("catalog");
    return NextResponse.json({ report: updated, resourceStatus: "TAKEDOWN" });
  }

  const updated = await prisma.report.update({
    where: { id: report.id },
    data: {
      status: "DISMISSED",
      handlerId: auth.user.id,
      handleNote: handleNote || "经核查未发现违规或侵权情形，驳回举报",
    },
  });

  return NextResponse.json({
    report: updated,
    resourceStatus: report.resource.status,
  });
}
