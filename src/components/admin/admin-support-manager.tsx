"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Heart, Plus, Save, Trash2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DonationConfig } from "@/lib/site-config";

interface DonationRow {
  id: string;
  donorName: string;
  amountCents: number;
  channel: string;
  message: string | null;
  donatedAt: string;
  isVisible: boolean;
}

export function AdminSupportManager({
  initialDonationConfig,
}: {
  initialDonationConfig: DonationConfig;
}) {
  const [config, setConfig] = useState<DonationConfig>(initialDonationConfig);
  const [savingCfg, setSavingCfg] = useState(false);
  const [uploadingField, setUploadingField] = useState<
    "wechatQrUrl" | "alipayQrUrl" | null
  >(null);
  const [cfgMsg, setCfgMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const [donations, setDonations] = useState<DonationRow[]>([]);
  const [donorName, setDonorName] = useState("");
  const [amountYuan, setAmountYuan] = useState("10");
  const [channel, setChannel] = useState("微信赞赏");
  const [message, setMessage] = useState("");
  const [adding, setAdding] = useState(false);

  const loadDonations = useCallback(async () => {
    const res = await fetch("/api/admin/donations");
    const data = (await res.json().catch(() => ({}))) as {
      donations?: DonationRow[];
    };
    if (res.ok && Array.isArray(data.donations)) {
      setDonations(data.donations);
    }
  }, []);

  useEffect(() => {
    void loadDonations();
  }, [loadDonations]);

  const handleUploadQr = async (
    field: "wechatQrUrl" | "alipayQrUrl",
    file: File | undefined
  ) => {
    if (!file) return;
    setUploadingField(field);
    setCfgMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload-asset", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        setCfgMsg({ type: "err", text: data.error || "图片上传失败" });
        return;
      }
      setConfig((prev) => ({ ...prev, [field]: data.url! }));
      setCfgMsg({ type: "ok", text: "图片已上传，请点击下方「保存打赏配置」生效" });
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    setCfgMsg(null);
    try {
      const res = await fetch("/api/admin/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ donationConfig: config }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        donationConfig?: DonationConfig;
        error?: string;
      };
      if (!res.ok || !data.donationConfig) {
        setCfgMsg({ type: "err", text: data.error || "保存失败" });
        return;
      }
      setConfig(data.donationConfig);
      setCfgMsg({ type: "ok", text: "打赏码与账单公示已保存" });
    } finally {
      setSavingCfg(false);
    }
  };

  const handleAddDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    const yuan = Number.parseFloat(amountYuan);
    if (!Number.isFinite(yuan) || yuan < 0) return;

    setAdding(true);
    try {
      const res = await fetch("/api/admin/donations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          donorName: donorName.trim() || "热心同学",
          amountCents: Math.round(yuan * 100),
          channel,
          message: message.trim() || null,
          isVisible: true,
        }),
      });
      if (res.ok) {
        setDonorName("");
        setMessage("");
        await loadDonations();
      }
    } finally {
      setAdding(false);
    }
  };

  const toggleVisibility = async (row: DonationRow) => {
    const res = await fetch(`/api/admin/donations/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isVisible: !row.isVisible }),
    });
    if (res.ok) {
      setDonations((prev) =>
        prev.map((d) =>
          d.id === row.id ? { ...d, isVisible: !row.isVisible } : d
        )
      );
    }
  };

  const deleteDonation = async (id: string) => {
    const res = await fetch(`/api/admin/donations/${id}`, { method: "DELETE" });
    if (res.ok) {
      setDonations((prev) => prev.filter((d) => d.id !== id));
    }
  };

  return (
    <div className="space-y-4">
      {/* 收款码与月度账单配置 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Heart className="h-4 w-4 text-rose-500" />
            打赏收款码与月度账单公示配置
          </CardTitle>
          <CardDescription>
            支持直接上传收款码图片（PNG/JPG/WEBP ≤ 5MB）或填写图片 URL；月度账单支持 Markdown 排版。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveConfig} className="space-y-3.5">
            {cfgMsg && (
              <div
                className={
                  cfgMsg.type === "ok"
                    ? "rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                }
              >
                {cfgMsg.text}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 text-xs">
                <span className="text-[var(--muted-foreground)]">微信赞赏码</span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={config.wechatQrUrl}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, wechatQrUrl: e.target.value }))
                    }
                    placeholder="/api/public-assets/donation/..."
                    className="h-9 flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
                  />
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-xs hover:bg-[var(--muted)]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingField === "wechatQrUrl" ? "上传中" : "上传"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        handleUploadQr("wechatQrUrl", e.target.files?.[0])
                      }
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <span className="text-[var(--muted-foreground)]">支付宝收款码</span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={config.alipayQrUrl}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, alipayQrUrl: e.target.value }))
                    }
                    placeholder="/api/public-assets/donation/..."
                    className="h-9 flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
                  />
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-xs hover:bg-[var(--muted)]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingField === "alipayQrUrl" ? "上传中" : "上传"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        handleUploadQr("alipayQrUrl", e.target.files?.[0])
                      }
                    />
                  </label>
                </div>
              </div>
            </div>

            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[var(--muted-foreground)]">爱发电主页链接（选填）</span>
              <input
                type="url"
                value={config.afdianUrl}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, afdianUrl: e.target.value }))
                }
                placeholder="https://afdian.com/a/..."
                className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="text-[var(--muted-foreground)]">
                月度账单透明公示（支持 Markdown）
              </span>
              <textarea
                rows={4}
                value={config.monthlyBillNote}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, monthlyBillNote: e.target.value }))
                }
                className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-2.5 text-xs"
              />
            </label>

            <Button type="submit" size="sm" disabled={savingCfg} className="gap-1.5">
              <Save className="h-3.5 w-3.5" />
              {savingCfg ? "保存中..." : "保存打赏配置"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* 赞助鸣谢记录管理 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">赞助鸣谢墙管理</CardTitle>
          <CardDescription>录入核对后的赞赏记录，或控制是否在公开鸣谢墙显示</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleAddDonation}
            className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border)] bg-[var(--muted)]/40 p-3 sm:grid-cols-5"
          >
            <input
              type="text"
              value={donorName}
              onChange={(e) => setDonorName(e.target.value)}
              placeholder="赞助者昵称"
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              value={amountYuan}
              onChange={(e) => setAmountYuan(e.target.value)}
              placeholder="金额（元）"
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
            />
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
            >
              <option value="微信赞赏">微信赞赏</option>
              <option value="支付宝">支付宝</option>
              <option value="爱发电">爱发电</option>
            </select>
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="留言（选填）"
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
            />
            <Button type="submit" size="sm" disabled={adding} className="h-8 gap-1 text-xs">
              <Plus className="h-3.5 w-3.5" />
              录入记录
            </Button>
          </form>

          {donations.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--muted-foreground)]">
              暂无赞助记录
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
              {donations.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{d.donorName}</span>
                      <Badge variant="secondary" className="text-[10px]">
                        {d.channel}
                      </Badge>
                      <span className="font-semibold text-rose-600">
                        ¥{(d.amountCents / 100).toFixed(2)}
                      </span>
                      {!d.isVisible && (
                        <Badge variant="outline" className="text-[10px]">
                          已隐藏
                        </Badge>
                      )}
                    </div>
                    {d.message && (
                      <p className="text-[var(--muted-foreground)]">“{d.message}”</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => toggleVisibility(d)}
                      className="h-7 gap-1 px-2 text-[11px]"
                    >
                      {d.isVisible ? (
                        <>
                          <EyeOff className="h-3 w-3" />
                          隐藏
                        </>
                      ) : (
                        <>
                          <Eye className="h-3 w-3" />
                          显示
                        </>
                      )}
                    </Button>
                    <button
                      type="button"
                      onClick={() => deleteDonation(d.id)}
                      aria-label="删除赞助记录"
                      className="rounded p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
