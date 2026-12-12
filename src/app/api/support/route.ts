import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getDonationConfig } from "@/lib/site-config";

export const dynamic = "force-dynamic";

export async function GET() {
  const [config, donations] = await Promise.all([
    getDonationConfig(),
    prisma.donation.findMany({
      where: { isVisible: true },
      orderBy: [{ donatedAt: "desc" }, { createdAt: "desc" }],
      take: 100,
      select: {
        id: true,
        donorName: true,
        amountCents: true,
        channel: true,
        message: true,
        donatedAt: true,
      },
    }),
  ]);

  const totalAmountCents = donations.reduce((acc, d) => acc + d.amountCents, 0);

  return NextResponse.json({
    config,
    donations,
    stats: {
      count: donations.length,
      totalAmountCents,
    },
  });
}
