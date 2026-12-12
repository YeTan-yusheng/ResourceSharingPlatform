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
  const existing = await prisma.donation.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "赞助记录不存在" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "请求体格式无效" }, { status: 400 });
  }

  const updateData: {
    donorName?: string;
    amountCents?: number;
    channel?: string;
    message?: string | null;
    isVisible?: boolean;
  } = {};

  if (typeof body.donorName === "string") {
    updateData.donorName = body.donorName.trim().slice(0, 40) || "热心同学";
  }
  if (typeof body.amountCents === "number") {
    if (!Number.isInteger(body.amountCents) || body.amountCents < 0) {
      return NextResponse.json({ error: "金额无效" }, { status: 400 });
    }
    updateData.amountCents = body.amountCents;
  }
  if (typeof body.channel === "string" && body.channel.trim()) {
    updateData.channel = body.channel.trim().slice(0, 30);
  }
  if (body.message !== undefined) {
    updateData.message =
      typeof body.message === "string" && body.message.trim()
        ? body.message.trim().slice(0, 200)
        : null;
  }
  if (typeof body.isVisible === "boolean") {
    updateData.isVisible = body.isVisible;
  }

  const donation = await prisma.donation.update({
    where: { id },
    data: updateData,
  });

  return NextResponse.json({ donation });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const deleted = await prisma.donation.deleteMany({ where: { id } });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "赞助记录不存在" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
