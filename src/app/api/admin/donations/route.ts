import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const donations = await prisma.donation.findMany({
    orderBy: [{ donatedAt: "desc" }, { createdAt: "desc" }],
    take: 200,
  });

  return NextResponse.json({ donations });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "请求体格式无效" }, { status: 400 });
  }

  const donorName =
    typeof body.donorName === "string" && body.donorName.trim()
      ? body.donorName.trim().slice(0, 40)
      : "热心同学";

  const amountCents = body.amountCents;
  if (
    typeof amountCents !== "number" ||
    !Number.isInteger(amountCents) ||
    amountCents < 0 ||
    amountCents > 10_000_000
  ) {
    return NextResponse.json({ error: "金额（分）格式无效" }, { status: 400 });
  }

  const channel =
    typeof body.channel === "string" && body.channel.trim()
      ? body.channel.trim().slice(0, 30)
      : "微信赞赏";

  const message =
    typeof body.message === "string" && body.message.trim()
      ? body.message.trim().slice(0, 200)
      : null;

  const isVisible =
    typeof body.isVisible === "boolean" ? body.isVisible : true;

  const donatedAt =
    typeof body.donatedAt === "string" && !Number.isNaN(Date.parse(body.donatedAt))
      ? new Date(body.donatedAt)
      : new Date();

  const donation = await prisma.donation.create({
    data: {
      donorName,
      amountCents,
      channel,
      message,
      isVisible,
      donatedAt,
    },
  });

  return NextResponse.json({ donation }, { status: 201 });
}
