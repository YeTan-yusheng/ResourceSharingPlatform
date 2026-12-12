import OpenAI from "openai";
import { getAiModelsFromEnv } from "@/lib/site-config";

export interface AiProbeResult {
  ok: boolean;
  model: string;
  latencyMs?: number;
  error?: string;
}

export function getAiModels() {
  return getAiModelsFromEnv();
}

export function createBailianClient(options?: {
  timeoutMs?: number;
  maxRetries?: number;
}): OpenAI {
  const apiKey = (process.env.AI_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("未配置 AI_API_KEY 环境变量，无法调用阿里云百炼服务");
  }

  const baseURL =
    (process.env.AI_BASE_URL || "").trim() ||
    "https://dashscope.aliyuncs.com/compatible-mode/v1";

  return new OpenAI({
    apiKey,
    baseURL,
    timeout: options?.timeoutMs ?? 45_000,
    maxRetries: options?.maxRetries ?? 1,
  });
}

function formatBailianProbeError(err: unknown, model: string): string {
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message : String(err || "");

  if (status === 401 || status === 403) {
    return "阿里云百炼鉴权失败（401/403），请检查 AI_API_KEY 是否正确或已过期";
  }
  if (status === 404) {
    return `模型 ${model} 不可用或接口地址有误（404），请检查 AI_MODEL_REVIEW 与 AI_BASE_URL`;
  }
  if (status === 429) {
    return "阿里云百炼额度不足或请求过于频繁（429），请检查账户余额与限流";
  }
  if (/timeout|timed out|abort/i.test(msg)) {
    return "连接阿里云百炼超时（>12s），请检查服务器网络是否畅通";
  }
  if (/ECONNREFUSED|ENOTFOUND|EAI_AGAIN|fetch failed/i.test(msg)) {
    return "无法连接阿里云百炼服务，请检查 AI_BASE_URL 与网络连通性";
  }
  return msg ? `AI 连通性检查失败：${msg}` : "AI 连通性检查失败，请稍后重试";
}

export async function testBailianConnection(): Promise<AiProbeResult> {
  const models = getAiModels();
  const apiKey = (process.env.AI_API_KEY || "").trim();
  if (!apiKey) {
    return {
      ok: false,
      model: models.review,
      error: "服务端尚未配置 AI_API_KEY，请在 .env 中配置后再开启 AI",
    };
  }

  const startedAt = Date.now();
  try {
    const client = createBailianClient({ timeoutMs: 12_000, maxRetries: 0 });
    await client.chat.completions.create({
      model: models.review,
      temperature: 0,
      max_tokens: 4,
      messages: [{ role: "user", content: "ping" }],
    });
    return {
      ok: true,
      model: models.review,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    return {
      ok: false,
      model: models.review,
      error: formatBailianProbeError(err, models.review),
    };
  }
}
