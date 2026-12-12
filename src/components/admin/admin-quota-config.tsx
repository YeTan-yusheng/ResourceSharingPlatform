"use client";

import { useEffect, useState } from "react";
import { Gauge, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { QuotaConfig } from "@/lib/site-config";

export function AdminQuotaConfig({
  initialQuota,
}: {
  initialQuota: QuotaConfig;
}) {
  const [form, setForm] = useState<QuotaConfig>(initialQuota);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  useEffect(() => {
    setForm(initialQuota);
  }, [initialQuota]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quotaConfig: form }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        quotaConfig?: QuotaConfig;
        error?: string;
      };
      if (!res.ok || !data.quotaConfig) {
        setMsg({ type: "err", text: data.error || "保存失败" });
        return;
      }
      setForm(data.quotaConfig);
      setMsg({ type: "ok", text: "每日配额配置已保存并立即生效" });
    } catch {
      setMsg({ type: "err", text: "网络请求异常" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Gauge className="h-4 w-4 text-[var(--primary)]" />
          每日下载与组题导出配额配置
        </CardTitle>
        <CardDescription>
          超级管理员默认不限次数；普通管理员与普通用户的每日默认上限可在此动态调整（24 小时内重复下载同一资料不重复扣额）。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          {msg && (
            <div
              className={
                msg.type === "ok"
                  ? "rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
              }
            >
              {msg.text}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[var(--muted-foreground)]">
                普通用户 · 每日下载上限（次）
              </span>
              <input
                type="number"
                min={1}
                max={1000}
                value={form.dailyDownloadLimit}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    dailyDownloadLimit: Number(e.target.value) || 1,
                  }))
                }
                className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[var(--muted-foreground)]">
                普通用户 · 每日组题导出上限（次）
              </span>
              <input
                type="number"
                min={1}
                max={1000}
                value={form.dailyExportLimit}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    dailyExportLimit: Number(e.target.value) || 1,
                  }))
                }
                className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[var(--muted-foreground)]">
                普通管理员 · 每日下载上限（次）
              </span>
              <input
                type="number"
                min={1}
                max={1000}
                value={form.adminDailyDownloadLimit}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    adminDailyDownloadLimit: Number(e.target.value) || 1,
                  }))
                }
                className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[var(--muted-foreground)]">
                普通管理员 · 每日组题导出上限（次）
              </span>
              <input
                type="number"
                min={1}
                max={1000}
                value={form.adminDailyExportLimit}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    adminDailyExportLimit: Number(e.target.value) || 1,
                  }))
                }
                className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
              />
            </label>
          </div>

          <Button type="submit" size="sm" disabled={saving} className="gap-1.5">
            <Save className="h-3.5 w-3.5" />
            {saving ? "保存中..." : "保存配额配置"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
