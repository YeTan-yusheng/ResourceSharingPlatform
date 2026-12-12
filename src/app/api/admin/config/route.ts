import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import {
  getDonationConfig,
  getQuotaConfig,
  updateDonationConfig,
  updateQuotaConfig,
  type DonationConfig,
  type QuotaConfig,
} from "@/lib/site-config";

export async function GET() {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const [quotaConfig, donationConfig] = await Promise.all([
    getQuotaConfig(),
    getDonationConfig(),
  ]);

  return NextResponse.json({ quotaConfig, donationConfig });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    quotaConfig?: Partial<QuotaConfig>;
    donationConfig?: Partial<DonationConfig>;
  } | null;

  if (!body || (!body.quotaConfig && !body.donationConfig)) {
    return NextResponse.json({ error: "请提供要更新的配置项" }, { status: 400 });
  }

  try {
    const quotaConfig = body.quotaConfig
      ? await updateQuotaConfig(body.quotaConfig)
      : await getQuotaConfig();
    const donationConfig = body.donationConfig
      ? await updateDonationConfig(body.donationConfig)
      : await getDonationConfig();

    return NextResponse.json({ quotaConfig, donationConfig });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "配置更新失败" },
      { status: 400 }
    );
  }
}
