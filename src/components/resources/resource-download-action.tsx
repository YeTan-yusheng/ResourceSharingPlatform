"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Heart,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DailyQuota } from "@/lib/auth";

interface DownloadSuccessState {
  downloadUrl: string;
  fileName: string;
  deducted: boolean;
  reusedWithin24h: boolean;
  quota: DailyQuota;
}

export function ResourceDownloadAction({
  resourceId,
  previewHref,
  hasPreview,
}: {
  resourceId: string;
  previewHref: string;
  hasPreview: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needLogin, setNeedLogin] = useState(false);
  const [success, setSuccess] = useState<DownloadSuccessState | null>(null);
  const [supportModalOpen, setSupportModalOpen] = useState(false);

  useEffect(() => {
    if (!supportModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSupportModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [supportModalOpen]);

  const handleDownload = async () => {
    setLoading(true);
    setErrorMsg(null);
    setNeedLogin(false);

    try {
      const res = await fetch(`/api/resources/${resourceId}/download`, {
        method: "POST",
      });

      if (res.status === 401) {
        setNeedLogin(true);
        setErrorMsg("请先登录后再下载原文件（在线预览免登录不限次数）。");
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        downloadUrl?: string;
        fileName?: string;
        deducted?: boolean;
        reusedWithin24h?: boolean;
        quota?: DailyQuota;
      };

      if (!res.ok || !data.downloadUrl || !data.quota) {
        setErrorMsg(data.error || "获取下载链接失败，请稍后重试");
        return;
      }

      setSuccess({
        downloadUrl: data.downloadUrl,
        fileName: data.fileName || "resource.pdf",
        deducted: Boolean(data.deducted),
        reusedWithin24h: Boolean(data.reusedWithin24h),
        quota: data.quota,
      });

      // 触发浏览器下载（不拦截，备用链接也展示在下方提示卡）
      const anchor = document.createElement("a");
      anchor.href = data.downloadUrl;
      anchor.download = data.fileName || "";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      setSupportModalOpen(true);
      router.refresh();
    } catch {
      setErrorMsg("网络请求异常，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  const quotaSummary = success
    ? success.quota.unlimited
      ? "超级管理员不限下载次数。"
      : success.reusedWithin24h
        ? `24 小时内重复下载同一资料不扣减当日额度（今日剩余 ${success.quota.download.remaining}/${success.quota.download.limit} 次）。`
        : `已扣减 1 次当日额度，今日剩余 ${success.quota.download.remaining}/${success.quota.download.limit} 次（在线预览始终不限次）。`
    : "";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {hasPreview ? (
          <Link href={previewHref}>
            <Button type="button" className="gap-1.5">
              在线预览与批注笔记
            </Button>
          </Link>
        ) : (
          <Button type="button" disabled className="gap-1.5">
            该资料暂未生成预览 PDF
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          disabled={loading}
          onClick={handleDownload}
          className="gap-1.5"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              正在签发安全下载链接...
            </>
          ) : (
            <>
              <Download className="h-4 w-4" />
              下载原文件
            </>
          )}
        </Button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          <p>{errorMsg}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {needLogin && (
              <Link href={`/login?next=${encodeURIComponent(`/resources/${resourceId}`)}`}>
                <Button size="sm" className="h-7 px-2.5 text-xs">
                  去登录
                </Button>
              </Link>
            )}
            <Link href="/upload">
              <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs">
                上传资料赚取额外配额
              </Button>
            </Link>
          </div>
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              下载已开始（链接 5 分钟内有效）
            </span>
            <a
              href={success.downloadUrl}
              download={success.fileName}
              className="inline-flex items-center gap-1 font-medium text-[var(--primary)] hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              若未自动下载请点此重试
            </a>
          </div>
          <p className="mt-1.5 text-[var(--muted-foreground)]">{quotaSummary}</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/70 pt-2 dark:border-emerald-900/60">
            <span className="text-[11px] text-[var(--muted-foreground)]">
              青理知库由同学们公益维护，觉得资料有帮助？
            </span>
            <Link
              href="/support"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:underline dark:text-rose-400"
            >
              <Heart className="h-3 w-3" />
              请服务器喝杯水 / 查看账单公示
            </Link>
          </div>
        </div>
      )}

      {/* 下载完成后的轻巧支持打赏弹窗 */}
      {supportModalOpen &&
        success &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="下载完成与支持我们"
            onClick={() => setSupportModalOpen(false)}
            className="fixed inset-0 z-[110] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
              className="w-full max-w-sm rounded-t-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-2xl sm:rounded-2xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold">资料已开始下载</h3>
                    <p className="text-[11px] text-[var(--muted-foreground)]">
                      {quotaSummary}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="关闭弹窗"
                  onClick={() => setSupportModalOpen(false)}
                  className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 rounded-xl border border-rose-200/70 bg-rose-50/60 p-3 text-xs dark:border-rose-900/50 dark:bg-rose-950/20">
                <p className="flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-300">
                  <Heart className="h-3.5 w-3.5 text-rose-500" />
                  支持青理知库公益运行
                </p>
                <p className="mt-1 leading-relaxed text-[var(--muted-foreground)]">
                  平台服务器、OSS 流量与 AI 审核均由同学自费维护。如果这份资料帮到了你，欢迎请服务器喝杯水，所有赞赏与支出按月公开公示。
                </p>
              </div>

              <div className="mt-4 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSupportModalOpen(false)}
                  className="flex-1"
                >
                  下次再说
                </Button>
                <Link
                  href="/support"
                  onClick={() => setSupportModalOpen(false)}
                  className="flex-1"
                >
                  <Button
                    type="button"
                    size="sm"
                    className="w-full gap-1.5 bg-rose-600 text-white hover:bg-rose-700"
                  >
                    <Heart className="h-3.5 w-3.5" />
                    去支持打赏
                  </Button>
                </Link>
              </div>

              <div className="mt-3 text-center">
                <a
                  href={success.downloadUrl}
                  download={success.fileName}
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--primary)] hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  未自动下载？点此重试（5 分钟内有效）
                </a>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
