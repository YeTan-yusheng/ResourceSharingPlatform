import { prisma } from "./prisma";

export interface QuotaConfig {
  dailyDownloadLimit: number;
  dailyExportLimit: number;
  adminDailyDownloadLimit: number;
  adminDailyExportLimit: number;
}

export interface DonationConfig {
  wechatQrUrl: string;
  alipayQrUrl: string;
  afdianUrl: string;
  monthlyBillNote: string;
}

export interface AiConfig {
  enabled: boolean;
}

export interface AiRuntimeStatus {
  enabled: boolean;
  apiKeyConfigured: boolean;
  baseUrl: string;
  models: {
    review: string;
    ocr: string;
    extract: string;
    explain: string;
  };
}

export const DEFAULT_QUOTA_CONFIG: QuotaConfig = {
  dailyDownloadLimit: 5,
  dailyExportLimit: 3,
  adminDailyDownloadLimit: 20,
  adminDailyExportLimit: 10,
};

export const DEFAULT_DONATION_CONFIG: DonationConfig = {
  wechatQrUrl: "",
  alipayQrUrl: "",
  afdianUrl: "",
  monthlyBillNote: "服务器与存储由青理工同学自费维护，后续将按月公示账单。",
};

function extractLimit(valueJson: unknown, fallback: number): number {
  const limit = (valueJson as { limit?: unknown } | null)?.limit;
  if (typeof limit === "number" && Number.isInteger(limit) && limit >= 1) {
    return limit;
  }
  return fallback;
}

export function isValidAssetOrHttpUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith("/api/public-assets/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function getQuotaConfig(): Promise<QuotaConfig> {
  const rows = await prisma.siteConfig.findMany({
    where: {
      key: {
        in: [
          "daily_download_limit",
          "daily_export_limit",
          "admin_daily_download_limit",
          "admin_daily_export_limit",
        ],
      },
    },
  });
  const byKey = new Map(rows.map((r) => [r.key, r.valueJson]));
  return {
    dailyDownloadLimit: extractLimit(
      byKey.get("daily_download_limit"),
      DEFAULT_QUOTA_CONFIG.dailyDownloadLimit
    ),
    dailyExportLimit: extractLimit(
      byKey.get("daily_export_limit"),
      DEFAULT_QUOTA_CONFIG.dailyExportLimit
    ),
    adminDailyDownloadLimit: extractLimit(
      byKey.get("admin_daily_download_limit"),
      DEFAULT_QUOTA_CONFIG.adminDailyDownloadLimit
    ),
    adminDailyExportLimit: extractLimit(
      byKey.get("admin_daily_export_limit"),
      DEFAULT_QUOTA_CONFIG.adminDailyExportLimit
    ),
  };
}

export async function updateQuotaConfig(
  input: Partial<QuotaConfig>
): Promise<QuotaConfig> {
  const pairs: Array<{ key: string; value: unknown; description: string }> = [];

  const checkLimit = (val: unknown, label: string): number => {
    if (
      typeof val !== "number" ||
      !Number.isInteger(val) ||
      val < 1 ||
      val > 1000
    ) {
      throw new Error(`${label}必须为 1~1000 的整数`);
    }
    return val;
  };

  if (input.dailyDownloadLimit !== undefined) {
    pairs.push({
      key: "daily_download_limit",
      value: { limit: checkLimit(input.dailyDownloadLimit, "普通用户每日下载限额") },
      description: "普通用户每日默认下载资料次数上限",
    });
  }
  if (input.dailyExportLimit !== undefined) {
    pairs.push({
      key: "daily_export_limit",
      value: { limit: checkLimit(input.dailyExportLimit, "普通用户每日导出限额") },
      description: "普通用户每日默认组题导出次数上限",
    });
  }
  if (input.adminDailyDownloadLimit !== undefined) {
    pairs.push({
      key: "admin_daily_download_limit",
      value: {
        limit: checkLimit(input.adminDailyDownloadLimit, "普通管理员每日下载限额"),
      },
      description: "普通管理员每日默认下载资料次数上限",
    });
  }
  if (input.adminDailyExportLimit !== undefined) {
    pairs.push({
      key: "admin_daily_export_limit",
      value: {
        limit: checkLimit(input.adminDailyExportLimit, "普通管理员每日导出限额"),
      },
      description: "普通管理员每日默认组题导出次数上限",
    });
  }

  for (const item of pairs) {
    await prisma.siteConfig.upsert({
      where: { key: item.key },
      update: { valueJson: item.value as object, description: item.description },
      create: {
        key: item.key,
        valueJson: item.value as object,
        description: item.description,
      },
    });
  }

  return getQuotaConfig();
}

export async function getDonationConfig(): Promise<DonationConfig> {
  const row = await prisma.siteConfig.findUnique({
    where: { key: "donation_config" },
  });
  const val = (row?.valueJson ?? {}) as Partial<DonationConfig>;
  return {
    wechatQrUrl: typeof val.wechatQrUrl === "string" ? val.wechatQrUrl : "",
    alipayQrUrl: typeof val.alipayQrUrl === "string" ? val.alipayQrUrl : "",
    afdianUrl: typeof val.afdianUrl === "string" ? val.afdianUrl : "",
    monthlyBillNote:
      typeof val.monthlyBillNote === "string"
        ? val.monthlyBillNote
        : DEFAULT_DONATION_CONFIG.monthlyBillNote,
  };
}

export async function updateDonationConfig(
  input: Partial<DonationConfig>
): Promise<DonationConfig> {
  const current = await getDonationConfig();
  const next: DonationConfig = {
    wechatQrUrl:
      typeof input.wechatQrUrl === "string"
        ? input.wechatQrUrl.trim()
        : current.wechatQrUrl,
    alipayQrUrl:
      typeof input.alipayQrUrl === "string"
        ? input.alipayQrUrl.trim()
        : current.alipayQrUrl,
    afdianUrl:
      typeof input.afdianUrl === "string"
        ? input.afdianUrl.trim()
        : current.afdianUrl,
    monthlyBillNote:
      typeof input.monthlyBillNote === "string"
        ? input.monthlyBillNote.trim()
        : current.monthlyBillNote,
  };

  if (
    !isValidAssetOrHttpUrl(next.wechatQrUrl) ||
    !isValidAssetOrHttpUrl(next.alipayQrUrl) ||
    !isValidAssetOrHttpUrl(next.afdianUrl)
  ) {
    throw new Error("收款码或外链 URL 格式不合法，仅支持 http(s):// 或站内资源路径");
  }

  if (next.monthlyBillNote.length > 5000) {
    throw new Error("月度账单公示内容不能超过 5000 字");
  }

  await prisma.siteConfig.upsert({
    where: { key: "donation_config" },
    update: { valueJson: next as unknown as object },
    create: {
      key: "donation_config",
      valueJson: next as unknown as object,
      description: "打赏码、爱发电外链及月度账单透明公示",
    },
  });

  return next;
}

export function getAiModelsFromEnv() {
  return {
    review: process.env.AI_MODEL_REVIEW || "qwen3.5-flash",
    ocr: process.env.AI_MODEL_OCR || "qwen-vl-ocr",
    extract: process.env.AI_MODEL_EXTRACT || "qwen3.5-flash",
    explain: process.env.AI_MODEL_EXPLAIN || "qwen-plus",
  };
}

export async function getAiConfig(): Promise<AiConfig> {
  const row = await prisma.siteConfig.findUnique({
    where: { key: "ai_enabled" },
  });
  const enabledVal = (row?.valueJson as { enabled?: unknown } | null)?.enabled;
  if (typeof enabledVal === "boolean") {
    return { enabled: enabledVal };
  }
  return { enabled: process.env.AI_ENABLED === "true" };
}

export async function updateAiConfig(enabled: boolean): Promise<AiConfig> {
  await prisma.siteConfig.upsert({
    where: { key: "ai_enabled" },
    update: { valueJson: { enabled } as object },
    create: {
      key: "ai_enabled",
      valueJson: { enabled } as object,
      description: "是否启用阿里云百炼 AI 审核与辅助功能",
    },
  });
  return { enabled };
}

export async function getAiRuntimeStatus(): Promise<AiRuntimeStatus> {
  const cfg = await getAiConfig();
  const baseUrl =
    process.env.AI_BASE_URL ||
    "https://dashscope.aliyuncs.com/compatible-mode/v1";
  const apiKey = (process.env.AI_API_KEY || "").trim();
  return {
    enabled: cfg.enabled,
    apiKeyConfigured: apiKey.length > 0,
    baseUrl,
    models: getAiModelsFromEnv(),
  };
}
