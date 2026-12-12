import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { testBailianConnection, type AiProbeResult } from "@/lib/ai/client";
import {
  getAiConfig,
  getAiRuntimeStatus,
  getDonationConfig,
  getQuotaConfig,
  updateAiConfig,
  updateDonationConfig,
  updateQuotaConfig,
  type AiConfig,
  type DonationConfig,
  type QuotaConfig,
} from "@/lib/site-config";

export async function GET() {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const [quotaConfig, donationConfig, aiConfig, aiStatus] = await Promise.all([
    getQuotaConfig(),
    getDonationConfig(),
    getAiConfig(),
    getAiRuntimeStatus(),
  ]);

  return NextResponse.json({
    quotaConfig,
    donationConfig,
    aiConfig,
    aiStatus,
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as {
    quotaConfig?: Partial<QuotaConfig>;
    donationConfig?: Partial<DonationConfig>;
    aiConfig?: Partial<AiConfig>;
  } | null;

  if (
    !body ||
    (!body.quotaConfig && !body.donationConfig && !body.aiConfig)
  ) {
    return NextResponse.json({ error: "请提供要更新的配置项" }, { status: 400 });
  }

  try {
    let aiProbe: AiProbeResult | undefined;
    if (body.aiConfig?.enabled === true) {
      aiProbe = await testBailianConnection();
      if (!aiProbe.ok) {
        return NextResponse.json(
          {
            error: aiProbe.error || "无法连通阿里云百炼 AI，开启失败",
            aiProbe,
          },
          { status: 400 }
        );
      }
    }

    const quotaConfig = body.quotaConfig
      ? await updateQuotaConfig(body.quotaConfig)
      : await getQuotaConfig();
    const donationConfig = body.donationConfig
      ? await updateDonationConfig(body.donationConfig)
      : await getDonationConfig();
    const aiConfig =
      body.aiConfig && typeof body.aiConfig.enabled === "boolean"
        ? await updateAiConfig(body.aiConfig.enabled)
        : await getAiConfig();
    const aiStatus = await getAiRuntimeStatus();

    return NextResponse.json({
      quotaConfig,
      donationConfig,
      aiConfig,
      aiStatus,
      ...(aiProbe ? { aiProbe } : {}),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "配置更新失败" },
      { status: 400 }
    );
  }
}
