"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Search, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { RESOURCE_TYPE_LABELS, formatFileSize } from "@/lib/resource-labels";
import type { AiReviewReport } from "@/lib/ai/review-engine";
import type { AiRuntimeStatus } from "@/lib/site-config";
import {
  AiReportCard,
  RiskBadge,
  type ReviewCourseOption,
  type ReviewResourceItem,
} from "./ai-report-card";
import {
  ReviewDecisionForm,
  type ReviewDecisionPayload,
} from "./review-decision-form";
import { ReviewPdfPreview } from "./review-pdf-preview";

export function ReviewWorkbench() {
  const [statusFilter, setStatusFilter] = useState<
    "PENDING" | "PUBLISHED" | "REJECTED" | "ALL"
  >("PENDING");
  const [riskFilter, setRiskFilter] = useState<
    "ALL" | "LOW" | "MEDIUM" | "HIGH" | "NONE"
  >("ALL");
  const [query, setQuery] = useState("");

  const [resources, setResources] = useState<ReviewResourceItem[]>([]);
  const [courses, setCourses] = useState<ReviewCourseOption[]>([]);
  const [counts, setCounts] = useState({
    pending: 0,
    published: 0,
    rejected: 0,
    highConfidenceGreenCount: 0,
  });
  const [aiStatus, setAiStatus] = useState<AiRuntimeStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [aiRunningId, setAiRunningId] = useState<string | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [deciding, setDeciding] = useState(false);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const captureThumbsRef = useRef<(() => Promise<string[]>) | null>(null);

  const loadList = useCallback(
    async (keepSelection = true) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          status: statusFilter,
          risk: riskFilter,
        });
        if (query.trim()) params.set("q", query.trim());

        const res = await fetch(`/api/review/resources?${params.toString()}`, {
          cache: "no-store",
        });
        const data = (await res.json().catch(() => ({}))) as {
          resources?: ReviewResourceItem[];
          counts?: typeof counts;
          aiStatus?: AiRuntimeStatus;
          courses?: ReviewCourseOption[];
          error?: string;
        };
        if (!res.ok) {
          setBanner({ type: "err", text: data.error || "加载审核队列失败" });
          return;
        }
        const list = data.resources || [];
        setResources(list);
        if (data.counts) setCounts(data.counts);
        if (data.aiStatus) setAiStatus(data.aiStatus);
        if (data.courses) setCourses(data.courses);

        setSelectedId((prev) => {
          if (keepSelection && prev && list.some((r) => r.id === prev)) {
            return prev;
          }
          return list[0]?.id ?? null;
        });
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, riskFilter, query]
  );

  useEffect(() => {
    void loadList(true);
  }, [loadList]);

  const selected = useMemo(
    () => resources.find((r) => r.id === selectedId) ?? null,
    [resources, selectedId]
  );

  const latestAiReview = useMemo(() => {
    if (!selected) return null;
    return selected.reviews.find((r) => r.stage === "AI") ?? null;
  }, [selected]);

  const handleRunAiCheck = async () => {
    if (!selected) return;
    setAiRunningId(selected.id);
    setBanner(null);
    try {
      const pageImages = captureThumbsRef.current
        ? await captureThumbsRef.current().catch(() => [])
        : [];

      const res = await fetch(`/api/review/resources/${selected.id}/ai-check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pageImages }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        report?: AiReviewReport;
      };
      if (!res.ok || !data.report) {
        setBanner({ type: "err", text: data.error || "AI 初审失败" });
        return;
      }
      setBanner({
        type: "ok",
        text: `AI 初审完成（模型：${data.report.model}，风险：${data.report.risk_level}，置信度：${data.report.confidence}%）`,
      });
      await loadList(true);
    } finally {
      setAiRunningId(null);
    }
  };

  const handleDecision = async (payload: ReviewDecisionPayload) => {
    if (!selected) return;
    if (payload.action === "REJECT" && !payload.comment) {
      setBanner({ type: "err", text: "驳回资料请填写或点选驳回原因" });
      return;
    }

    setDeciding(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/review/resources/${selected.id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "审核提交失败" });
        return;
      }
      setBanner({
        type: "ok",
        text:
          payload.action === "APPROVE"
            ? "已审核通过并发布至公共库！"
            : "已驳回该资料并记录原因。",
      });
      await loadList(false);
    } finally {
      setDeciding(false);
    }
  };

  const handleTakedown = async (comment: string) => {
    if (!selected) return;
    setDeciding(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/review/resources/${selected.id}/takedown`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "TAKEDOWN", comment }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "下架失败" });
        return;
      }
      setBanner({
        type: "ok",
        text: "已执行秒级下架！该资料现已从前台隐藏并记录留痕。",
      });
      await loadList(false);
    } finally {
      setDeciding(false);
    }
  };

  const handleBatchApprove = async () => {
    setBatchRunning(true);
    setBanner(null);
    try {
      const res = await fetch("/api/review/resources/batch-approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => ({}))) as {
        approvedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "批量通过失败" });
        return;
      }
      setBanner({
        type: "ok",
        text: `已批量通过 ${data.approvedCount ?? 0} 份高置信绿灯（≥90%）资料！`,
      });
      await loadList(false);
    } finally {
      setBatchRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 状态栏与批量工具 */}
      <Card>
        <CardContent className="space-y-3 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["PENDING", `待审核 (${counts.pending})`],
                  ["PUBLISHED", `已通过 (${counts.published})`],
                  ["REJECTED", `已驳回 (${counts.rejected})`],
                  ["ALL", "全部"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    statusFilter === key
                      ? "bg-[var(--primary)] text-white"
                      : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {aiStatus && (
                <Badge
                  variant={
                    aiStatus.enabled && aiStatus.apiKeyConfigured
                      ? "secondary"
                      : "outline"
                  }
                  className="text-[11px]"
                >
                  {aiStatus.enabled
                    ? aiStatus.apiKeyConfigured
                      ? `AI 已启用 · ${aiStatus.models.review}`
                      : "AI 已开（未配置 Key）"
                    : "纯人工模式（AI 已关闭）"}
                </Badge>
              )}

              <Button
                type="button"
                size="sm"
                disabled={
                  batchRunning || counts.highConfidenceGreenCount === 0
                }
                onClick={handleBatchApprove}
                className="h-8 gap-1.5 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
              >
                {batchRunning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                高置信绿灯批量通过 ({counts.highConfidenceGreenCount})
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[var(--muted-foreground)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索资料标题、课程名或上传者..."
                className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] pl-8 pr-3 text-xs outline-none focus:border-[var(--primary)]"
              />
            </div>

            <select
              value={riskFilter}
              onChange={(e) =>
                setRiskFilter(e.target.value as typeof riskFilter)
              }
              className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
            >
              <option value="ALL">全部 AI 风险等级</option>
              <option value="LOW">仅绿灯（低风险）</option>
              <option value="MEDIUM">仅黄灯（需复核）</option>
              <option value="HIGH">仅红灯（高风险）</option>
              <option value="NONE">尚未 AI 初审</option>
            </select>
          </div>

          {banner && (
            <div
              className={
                banner.type === "ok"
                  ? "rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
              }
            >
              {banner.text}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 主操作区：左队列 + 右审阅台 */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-4">
          {loading ? (
            <Card>
              <CardContent className="py-8 text-center text-xs text-[var(--muted-foreground)]">
                正在加载审核队列...
              </CardContent>
            </Card>
          ) : resources.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-xs text-[var(--muted-foreground)]">
                当前筛选条件下暂无待处理资料。
              </CardContent>
            </Card>
          ) : (
            resources.map((item) => {
              const active = item.id === selectedId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    active
                      ? "border-[var(--primary)] bg-[var(--primary)]/5"
                      : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]/40"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <RiskBadge
                      level={item.aiRiskLevel}
                      confidence={item.aiConfidence}
                    />
                    <span className="text-[10px] text-[var(--muted-foreground)]">
                      {item.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs font-semibold">
                    {item.title}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                    {item.course.name} · {RESOURCE_TYPE_LABELS[item.resourceType]} ·{" "}
                    {item.uploader.nickname}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="space-y-4 lg:col-span-8">
          {!selected ? (
            <Card>
              <CardContent className="py-12 text-center text-xs text-[var(--muted-foreground)]">
                请在左侧选择一条资料进行审阅。
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid gap-4 xl:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">
                      {selected.fileExt === "md"
                        ? "Markdown 在线审阅"
                        : "PDF 在线审阅"}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {selected.originalFileName} ·{" "}
                      {formatFileSize(selected.fileSize)}
                      {selected.pageCount ? ` · ${selected.pageCount} 页` : ""}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ReviewPdfPreview
                      resourceId={selected.id}
                      hasPreviewPdf={Boolean(selected.previewPdfKey)}
                      fileExt={selected.fileExt}
                      onRegisterCaptureThumbnails={(fn) => {
                        captureThumbsRef.current = fn;
                      }}
                    />
                  </CardContent>
                </Card>

                <AiReportCard
                  selected={selected}
                  latestAiReview={latestAiReview}
                  aiStatus={aiStatus}
                  aiRunning={aiRunningId === selected.id}
                  onRunAiCheck={handleRunAiCheck}
                />
              </div>

              <ReviewDecisionForm
                key={selected.id}
                selected={selected}
                courses={courses}
                deciding={deciding}
                onDecision={handleDecision}
                onTakedown={handleTakedown}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
