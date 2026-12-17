"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ANSWER_TYPE_OPTIONS,
  RESOURCE_TYPE_LABELS,
  RESOURCE_TYPE_OPTIONS,
  SEMESTER_OPTIONS,
  formatFileSize,
} from "@/lib/resource-labels";
import type { AiReviewReport } from "@/lib/ai/review-engine";
import type { AiRuntimeStatus } from "@/lib/site-config";
import { ReviewPdfPreview } from "./review-pdf-preview";

interface ReviewCourseOption {
  id: string;
  code: string;
  name: string;
  isApproved: boolean;
}

interface ReviewRecordItem {
  id: string;
  stage: "AI" | "HUMAN";
  decision: "PASS" | "REJECT" | "FLAG";
  aiModel: string | null;
  aiRiskLevel: "LOW" | "MEDIUM" | "HIGH" | null;
  aiConfidence: number | null;
  aiReportJson: AiReviewReport | null;
  comment: string | null;
  createdAt: string;
  reviewer: { id: string; nickname: string } | null;
}

interface ReviewResourceItem {
  id: string;
  title: string;
  description: string | null;
  aiSummary: string | null;
  academicYear: string;
  semester: "FIRST" | "SECOND" | "ANY";
  resourceType:
    | "FINAL_EXAM"
    | "FINAL_RECALL"
    | "MIDTERM_EXAM"
    | "MOCK_EXAM"
    | "REVIEW_NOTES"
    | "LAB_REPORT"
    | "SLIDES";
  answerType: "NONE" | "STUDENT" | "OFFICIAL";
  paperType: "A" | "B" | "GENERAL";
  examMode: "CLOSED_BOOK" | "OPEN_BOOK" | "COMPUTER" | "NOT_APPLICABLE";
  originalFileName: string;
  fileExt: string;
  fileSize: number;
  pageCount: number | null;
  previewPdfKey: string | null;
  status: "PENDING" | "AI_REVIEWING" | "PUBLISHED" | "REJECTED" | "TAKEDOWN";
  aiRiskLevel: "LOW" | "MEDIUM" | "HIGH" | null;
  aiConfidence: number | null;
  createdAt: string;
  school: { id: string; name: string };
  campus: { id: string; name: string } | null;
  course: {
    id: string;
    code: string;
    name: string;
    aliases: string[];
    isApproved: boolean;
  };
  uploader: { id: string; nickname: string; email: string };
  reviews: ReviewRecordItem[];
}

const REJECT_PRESETS = [
  "文件模糊或残缺，无法正常阅读",
  "所选课程或资料类型与内容明显不符",
  "包含广告引流二维码或无关推广内容",
  "疑似整本出版教材扫描或未公开泄密试卷",
];

function RiskBadge({
  level,
  confidence,
}: {
  level: "LOW" | "MEDIUM" | "HIGH" | null;
  confidence: number | null;
}) {
  if (!level) {
    return (
      <Badge variant="outline" className="text-[10px]">
        未 AI 初审
      </Badge>
    );
  }
  if (level === "LOW") {
    return (
      <Badge className="gap-1 bg-emerald-600 text-[10px] text-white">
        <CheckCircle2 className="h-3 w-3" />
        绿灯{confidence !== null ? ` · ${confidence}%` : ""}
      </Badge>
    );
  }
  if (level === "MEDIUM") {
    return (
      <Badge className="gap-1 bg-amber-500 text-[10px] text-white">
        <AlertTriangle className="h-3 w-3" />
        黄灯{confidence !== null ? ` · ${confidence}%` : ""}
      </Badge>
    );
  }
  return (
    <Badge className="gap-1 bg-red-600 text-[10px] text-white">
      <ShieldAlert className="h-3 w-3" />
      红灯{confidence !== null ? ` · ${confidence}%` : ""}
    </Badge>
  );
}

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

  // 元信息快捷修订表单（严格不含任课老师）
  const [editCourseId, setEditCourseId] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editYear, setEditYear] = useState("");
  const [editSemester, setEditSemester] =
    useState<ReviewResourceItem["semester"]>("ANY");
  const [editType, setEditType] =
    useState<ReviewResourceItem["resourceType"]>("FINAL_EXAM");
  const [editAnswerType, setEditAnswerType] =
    useState<ReviewResourceItem["answerType"]>("NONE");
  const [editPaperType, setEditPaperType] =
    useState<ReviewResourceItem["paperType"]>("GENERAL");
  const [editExamMode, setEditExamMode] =
    useState<ReviewResourceItem["examMode"]>("CLOSED_BOOK");
  const [editSummary, setEditSummary] = useState("");
  const [comment, setComment] = useState("");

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

  useEffect(() => {
    if (!selected) return;
    setEditCourseId(selected.course.id);
    setEditTitle(selected.title);
    setEditYear(selected.academicYear);
    setEditSemester(selected.semester);
    setEditType(selected.resourceType);
    setEditAnswerType(selected.answerType);
    setEditPaperType(selected.paperType);
    setEditExamMode(selected.examMode);
    setEditSummary(selected.aiSummary || "");
    setComment("");
  }, [selected]);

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

  const handleDecision = async (action: "APPROVE" | "REJECT") => {
    if (!selected) return;
    if (action === "REJECT" && !comment.trim()) {
      setBanner({ type: "err", text: "驳回资料请填写或点选驳回原因" });
      return;
    }

    setDeciding(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/review/resources/${selected.id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          comment: comment.trim(),
          metadata: {
            courseId: editCourseId,
            title: editTitle,
            academicYear: editYear,
            semester: editSemester,
            resourceType: editType,
            answerType: editAnswerType,
            paperType: editPaperType,
            examMode: editExamMode,
            aiSummary: editSummary,
          },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "审核提交失败" });
        return;
      }
      setBanner({
        type: "ok",
        text:
          action === "APPROVE"
            ? "已审核通过并发布至公共库！"
            : "已驳回该资料并记录原因。",
      });
      await loadList(false);
    } finally {
      setDeciding(false);
    }
  };

  const handleTakedown = async () => {
    if (!selected) return;
    setDeciding(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/review/resources/${selected.id}/takedown`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "TAKEDOWN",
          comment: comment.trim(),
        }),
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
        {/* 左侧审核队列 */}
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
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--muted-foreground)]">
                    <span>{item.course.name}</span>
                    {!item.course.isApproved && (
                      <Badge variant="outline" className="text-[10px]">
                        新课申请
                      </Badge>
                    )}
                    <span>·</span>
                    <span>{RESOURCE_TYPE_LABELS[item.resourceType]}</span>
                    <span>·</span>
                    <span>{item.uploader.nickname}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* 右侧审阅详情与双轨操作 */}
        <div className="space-y-4 lg:col-span-8">
          {!selected ? (
            <Card>
              <CardContent className="py-12 text-center text-xs text-[var(--muted-foreground)]">
                请在左侧选择一条资料进行审阅。
              </CardContent>
            </Card>
          ) : (
            <>
              {/* 资料预览 + AI 体检卡 */}
              <div className="grid gap-4 xl:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">
                      {selected.fileExt === "md" ? "Markdown 在线审阅" : "PDF 在线审阅"}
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

                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="flex items-center gap-1.5 text-sm">
                        <Sparkles className="h-4 w-4 text-[var(--primary)]" />
                        AI 一键初审体检卡
                      </CardTitle>
                      <RiskBadge
                        level={selected.aiRiskLevel}
                        confidence={selected.aiConfidence}
                      />
                    </div>
                    <CardDescription className="text-xs">
                      默认路由：{aiStatus?.models.review ?? "qwen3.5-flash"} +{" "}
                      {aiStatus?.models.ocr ?? "qwen-vl-ocr"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    {latestAiReview?.aiReportJson ? (
                      <div className="space-y-2 rounded-xl bg-[var(--muted)]/50 p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">课程匹配度</span>
                          <Badge
                            variant={
                              latestAiReview.aiReportJson.course_match?.matched
                                ? "secondary"
                                : "outline"
                            }
                            className="text-[10px]"
                          >
                            {latestAiReview.aiReportJson.course_match?.matched
                              ? "匹配一致"
                              : "疑似不匹配"}
                          </Badge>
                        </div>
                        <p className="text-[var(--muted-foreground)]">
                          {latestAiReview.aiReportJson.course_match?.reason}
                        </p>

                        {latestAiReview.aiReportJson.quality_issues?.length >
                          0 && (
                          <div>
                            <p className="font-semibold text-amber-600">
                              质量提示
                            </p>
                            <ul className="list-disc pl-4 text-[var(--muted-foreground)]">
                              {latestAiReview.aiReportJson.quality_issues.map(
                                (q, i) => (
                                  <li key={i}>{q}</li>
                                )
                              )}
                            </ul>
                          </div>
                        )}

                        {latestAiReview.aiReportJson.compliance_warnings
                          ?.length > 0 && (
                          <div>
                            <p className="font-semibold text-red-600">
                              合规警告
                            </p>
                            <ul className="list-disc pl-4 text-red-600">
                              {latestAiReview.aiReportJson.compliance_warnings.map(
                                (w, i) => (
                                  <li key={i}>{w}</li>
                                )
                              )}
                            </ul>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-[var(--muted-foreground)]">
                        尚未执行 AI 初审。可点击下方按钮调用百炼 AI 体检，或直接人工终审。
                      </div>
                    )}

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        aiRunningId === selected.id ||
                        !aiStatus?.enabled ||
                        !aiStatus?.apiKeyConfigured ||
                        (selected.status !== "PENDING" &&
                          selected.status !== "AI_REVIEWING")
                      }
                      onClick={handleRunAiCheck}
                      className="w-full gap-1.5"
                    >
                      {aiRunningId === selected.id ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          正在调用 AI 初审...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
                          {latestAiReview ? "重新执行 AI 一键初审" : "执行 AI 一键初审"}
                        </>
                      )}
                    </Button>
                    {!aiStatus?.enabled && (
                      <p className="text-[11px] text-[var(--muted-foreground)]">
                        提示：当前超级管理员已关闭 AI 初审总开关，已自动降级为纯人工审核。
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* 元信息快捷修订 & 人工终审 */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">
                    元信息核对与人工终审（最终决策权归人）
                  </CardTitle>
                  <CardDescription className="text-xs">
                    上传者：{selected.uploader.nickname}（{selected.uploader.email}
                    ）· 所属：{selected.school.name}
                    {selected.campus ? ` · ${selected.campus.name}` : ""}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="flex flex-col gap-1 sm:col-span-2">
                      <span className="text-[var(--muted-foreground)]">
                        资料标题
                      </span>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[var(--muted-foreground)]">
                        归属课程
                        {!selected.course.isApproved && "（含新课申请，通过后自动生效）"}
                      </span>
                      <select
                        value={editCourseId}
                        onChange={(e) => setEditCourseId(e.target.value)}
                        className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                      >
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                            {!c.isApproved ? " [新课待审]" : ""}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[var(--muted-foreground)]">学年</span>
                      <input
                        type="text"
                        value={editYear}
                        onChange={(e) => setEditYear(e.target.value)}
                        className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[var(--muted-foreground)]">学期</span>
                      <select
                        value={editSemester}
                        onChange={(e) =>
                          setEditSemester(
                            e.target.value as ReviewResourceItem["semester"]
                          )
                        }
                        className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                      >
                        {SEMESTER_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[var(--muted-foreground)]">
                        资料类型
                      </span>
                      <select
                        value={editType}
                        onChange={(e) =>
                          setEditType(
                            e.target.value as ReviewResourceItem["resourceType"]
                          )
                        }
                        className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                      >
                        {RESOURCE_TYPE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[var(--muted-foreground)]">
                        答案情况
                      </span>
                      <select
                        value={editAnswerType}
                        onChange={(e) =>
                          setEditAnswerType(
                            e.target.value as ReviewResourceItem["answerType"]
                          )
                        }
                        className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                      >
                        {ANSWER_TYPE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="text-[var(--muted-foreground)]">
                          卷别
                        </span>
                        <select
                          value={editPaperType}
                          onChange={(e) =>
                            setEditPaperType(
                              e.target.value as ReviewResourceItem["paperType"]
                            )
                          }
                          className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                        >
                          <option value="GENERAL">通用卷</option>
                          <option value="A">A卷</option>
                          <option value="B">B卷</option>
                        </select>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-[var(--muted-foreground)]">
                          考试形式
                        </span>
                        <select
                          value={editExamMode}
                          onChange={(e) =>
                            setEditExamMode(
                              e.target.value as ReviewResourceItem["examMode"]
                            )
                          }
                          className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                        >
                          <option value="CLOSED_BOOK">闭卷</option>
                          <option value="OPEN_BOOK">开卷</option>
                          <option value="COMPUTER">上机考试</option>
                          <option value="NOT_APPLICABLE">非考试资料</option>
                        </select>
                      </label>
                    </div>
                  </div>

                  <label className="flex flex-col gap-1">
                    <span className="text-[var(--muted-foreground)]">
                      内容摘要（通过后将展示在前台资料详情页）
                    </span>
                    <textarea
                      rows={2}
                      value={editSummary}
                      onChange={(e) => setEditSummary(e.target.value)}
                      placeholder="可由 AI 自动生成或人工填写 2~3 句摘要..."
                      className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-2 text-xs"
                    />
                  </label>

                  <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
                    <span className="text-[var(--muted-foreground)]">
                      审核批注 / 驳回原因（驳回必填）
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {REJECT_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setComment(preset)}
                          className="rounded-md border border-[var(--border)] bg-[var(--muted)]/50 px-2 py-1 text-[11px] hover:border-[var(--primary)]"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="填写审核说明或驳回原因..."
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2 text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap justify-end gap-2 pt-1">
                    {selected.status === "PUBLISHED" && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={deciding}
                        onClick={handleTakedown}
                        className="gap-1.5 border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-900 dark:text-amber-300 dark:hover:bg-amber-950/30"
                      >
                        <ShieldAlert className="h-4 w-4" />
                        秒级下架
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      disabled={deciding}
                      onClick={() => handleDecision("REJECT")}
                      className="gap-1.5 border-red-300 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/30"
                    >
                      <XCircle className="h-4 w-4" />
                      驳回
                    </Button>
                    <Button
                      type="button"
                      disabled={deciding}
                      onClick={() => handleDecision("APPROVE")}
                      className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {deciding ? "处理中..." : "审核通过并发布"}
                    </Button>
                  </div>

                  {selected.reviews.length > 0 && (
                    <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
                      <p className="font-semibold text-[var(--muted-foreground)]">
                        审核历史记录
                      </p>
                      {selected.reviews.map((rev) => (
                        <div
                          key={rev.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--muted)]/40 px-2.5 py-1.5 text-[11px]"
                        >
                          <span>
                            [{rev.stage === "AI" ? "AI初审" : "人工终审"}]{" "}
                            {rev.decision} · {rev.comment || "无批注"}
                            {rev.reviewer ? `（${rev.reviewer.nickname}）` : ""}
                          </span>
                          <span className="text-[var(--muted-foreground)]">
                            {rev.createdAt.slice(0, 16).replace("T", " ")}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
