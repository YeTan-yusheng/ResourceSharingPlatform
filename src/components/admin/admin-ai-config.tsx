"use client";

import { useState } from "react";
import { Loader2, PlugZap, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AiProbeResult } from "@/lib/ai/client";
import type { AiRuntimeStatus } from "@/lib/site-config";

export function AdminAiConfig({
  initialAiStatus,
}: {
  initialAiStatus: AiRuntimeStatus;
}) {
  const [status, setStatus] = useState<AiRuntimeStatus>(initialAiStatus);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const testConnection = async () => {
    setTesting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/ai/test", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as Partial<AiProbeResult>;
      if (res.ok && data.ok) {
        setMsg({
          type: "ok",
          text: `连通性正常：模型 ${data.model ?? status.models.review} 响应耗时 ${data.latencyMs ?? 0} ms`,
        });
      } else {
        setMsg({
          type: "err",
          text: data.error || "AI 连通性测试失败，请检查配置与网络",
        });
      }
    } catch {
      setMsg({ type: "err", text: "网络请求异常，无法完成连通性测试" });
    } finally {
      setTesting(false);
    }
  };

  const toggleAi = async (nextEnabled: boolean) => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aiConfig: { enabled: nextEnabled } }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        aiStatus?: AiRuntimeStatus;
        aiProbe?: AiProbeResult;
        error?: string;
      };
      if (res.ok && data.aiStatus) {
        setStatus(data.aiStatus);
        setMsg({
          type: "ok",
          text: nextEnabled
            ? `已通过连通性校验（${data.aiProbe?.model ?? status.models.review}，耗时 ${data.aiProbe?.latencyMs ?? 0} ms）并开启 AI 一键初审`
            : "已关闭 AI 辅助，全站审核已无缝降级为纯人工审核",
        });
      } else {
        setMsg({
          type: "err",
          text: data.error || "切换失败，未能连通阿里云百炼服务",
        });
      }
    } catch {
      setMsg({ type: "err", text: "网络请求异常，无法保存设置" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-[var(--primary)]" />
            阿里云百炼 AI 总开关与分级路由状态
          </CardTitle>
          <Badge variant={status.enabled ? "default" : "outline"}>
            {status.enabled ? "已开启" : "已关闭（纯人工模式）"}
          </Badge>
        </div>
        <CardDescription>
          开启前将自动向百炼模型发送真实连通性探测；关闭或额度耗尽时自动降级为硬规则预检 + 人工终审。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {msg && (
          <div
            className={
              msg.type === "ok"
                ? "rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            }
          >
            {msg.text}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--muted)]/50 p-3 sm:grid-cols-4">
          <div>
            <p className="text-[var(--muted-foreground)]">AI 一键初审</p>
            <p className="mt-0.5 font-semibold">{status.models.review}</p>
          </div>
          <div>
            <p className="text-[var(--muted-foreground)]">扫描件 OCR</p>
            <p className="mt-0.5 font-semibold">{status.models.ocr}</p>
          </div>
          <div>
            <p className="text-[var(--muted-foreground)]">试卷拆题草稿</p>
            <p className="mt-0.5 font-semibold">{status.models.extract}</p>
          </div>
          <div>
            <p className="text-[var(--muted-foreground)]">错题按需讲题</p>
            <p className="mt-0.5 font-semibold">{status.models.explain}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[var(--muted-foreground)]">
            API Key 状态：
            {status.apiKeyConfigured
              ? "已配置 AI_API_KEY"
              : "未配置 AI_API_KEY（请在 .env 中配置后使用 AI 初审）"}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={testing || saving}
              onClick={testConnection}
              className="gap-1.5"
            >
              {testing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  探测中...
                </>
              ) : (
                <>
                  <PlugZap className="h-3.5 w-3.5" />
                  测试连通性
                </>
              )}
            </Button>

            <Button
              type="button"
              size="sm"
              variant={status.enabled ? "outline" : "default"}
              disabled={saving || testing}
              onClick={() => toggleAi(!status.enabled)}
              className="gap-1.5"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {status.enabled ? "关闭中..." : "正在检测连通性并开启..."}
                </>
              ) : status.enabled ? (
                "关闭 AI（切换纯人工模式）"
              ) : (
                "开启阿里云百炼 AI"
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
