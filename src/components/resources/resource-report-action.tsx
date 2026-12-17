"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { CheckCircle2, Flag, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const REPORT_REASONS = [
  "版权侵权 / 整本出版教材扫描",
  "未公开泄密试卷",
  "涉黄涉政或违法违规内容",
  "引流广告或垃圾推广文件",
  "文件损坏 / 空白页 / 货不对板",
  "其他违规问题",
];

export function ResourceReportAction({
  resourceId,
  resourceTitle,
}: {
  resourceId: string;
  resourceTitle: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [detail, setDetail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [needLogin, setNeedLogin] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setNeedLogin(false);

    try {
      const res = await fetch(`/api/resources/${resourceId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, detail }),
      });

      if (res.status === 401) {
        setNeedLogin(true);
        setErrorMsg("请先登录后再提交举报，方便管理员核查与反馈。");
        return;
      }

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || "举报提交失败，请稍后重试");
        return;
      }

      setSubmitted(true);
      setDetail("");
    } catch {
      setErrorMsg("网络请求异常，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => {
          setSubmitted(false);
          setErrorMsg(null);
          setNeedLogin(false);
          setOpen(true);
        }}
        className="gap-1.5 text-xs text-[var(--muted-foreground)] hover:text-red-600"
      >
        <Flag className="h-3.5 w-3.5" />
        侵权 / 违规举报
      </Button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="侵权或违规内容举报"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[110] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))",
              }}
              className="w-full max-w-md rounded-t-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-2xl sm:rounded-2xl"
            >
              <div className="flex items-start justify-between gap-2 border-b border-[var(--border)] pb-3">
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                    <Flag className="h-4 w-4 text-red-500" />
                    侵权 / 违规内容举报
                  </h3>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--muted-foreground)]">
                    资料：{resourceTitle}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="关闭弹窗"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {submitted ? (
                <div className="mt-4 space-y-4 text-xs">
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold">举报已提交</p>
                      <p className="mt-1">
                        管理员收到后将尽快核查，若确认存在侵权或违规情形将立即下架处理。
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setOpen(false)}
                    className="w-full"
                  >
                    完成
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-xs">
                  {errorMsg && (
                    <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                      <p>{errorMsg}</p>
                      {needLogin && (
                        <Link
                          href={`/login?next=${encodeURIComponent(`/resources/${resourceId}`)}`}
                          className="mt-1.5 inline-block font-semibold underline"
                        >
                          立即前往登录 →
                        </Link>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <span className="font-medium text-[var(--muted-foreground)]">
                      举报原因 *
                    </span>
                    <div className="grid grid-cols-1 gap-1.5">
                      {REPORT_REASONS.map((item) => (
                        <label
                          key={item}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 transition-colors ${
                            reason === item
                              ? "border-red-400 bg-red-50/50 text-red-700 dark:border-red-800 dark:bg-red-950/30 dark:text-red-300"
                              : "border-[var(--border)] hover:bg-[var(--muted)]"
                          }`}
                        >
                          <input
                            type="radio"
                            name="reportReason"
                            value={item}
                            checked={reason === item}
                            onChange={() => setReason(item)}
                          />
                          <span>{item}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <label className="flex flex-col gap-1">
                    <span className="font-medium text-[var(--muted-foreground)]">
                      补充说明（选填，最多 500 字）
                    </span>
                    <textarea
                      rows={3}
                      maxLength={500}
                      value={detail}
                      onChange={(e) => setDetail(e.target.value)}
                      placeholder="例如：第几页存在出版教材版权页、广告二维码或与课程不符情况..."
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2.5 text-xs outline-none focus:border-[var(--primary)]"
                    />
                  </label>

                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setOpen(false)}
                    >
                      取消
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={submitting}
                      className="gap-1.5 bg-red-600 text-white hover:bg-red-700"
                    >
                      {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      提交举报
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
