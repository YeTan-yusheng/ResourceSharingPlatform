"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Flag,
  Loader2,
  RotateCcw,
  Search,
  ShieldAlert,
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

interface ReportRow {
  id: string;
  resourceId: string;
  reason: string;
  detail: string | null;
  status: "PENDING" | "RESOLVED" | "DISMISSED";
  handleNote: string | null;
  createdAt: string;
  resource: {
    id: string;
    title: string;
    status: string;
    fileExt: string;
    academicYear: string;
    course: { id: string; name: string };
    uploader: { id: string; nickname: string; email: string };
  };
  reporter: { id: string; nickname: string; email: string };
  handler: { id: string; nickname: string } | null;
}

interface TakedownResourceRow {
  id: string;
  title: string;
  status: string;
  fileExt: string;
  academicYear: string;
  updatedAt: string;
  course: { id: string; name: string };
  uploader: { id: string; nickname: string; email: string };
  reviews: {
    comment: string | null;
    createdAt: string;
    reviewer: { nickname: string } | null;
  }[];
}

const REPORT_STATUS_BADGE: Record<
  ReportRow["status"],
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  PENDING: { label: "待核查", variant: "default" },
  RESOLVED: { label: "已核实下架", variant: "secondary" },
  DISMISSED: { label: "已驳回举报", variant: "outline" },
};

export function ReportManager() {
  const [view, setView] = useState<
    "PENDING" | "RESOLVED" | "DISMISSED" | "TAKEDOWN"
  >("PENDING");
  const [query, setQuery] = useState("");
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [takedownResources, setTakedownResources] = useState<
    TakedownResourceRow[]
  >([]);
  const [counts, setCounts] = useState({
    pending: 0,
    resolved: 0,
    dismissed: 0,
    takedown: 0,
  });
  const [loading, setLoading] = useState(true);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("status", view === "TAKEDOWN" ? "ALL" : view);
      if (query.trim()) params.set("q", query.trim());

      const res = await fetch(`/api/review/reports?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        reports?: ReportRow[];
        takedownResources?: TakedownResourceRow[];
        counts?: typeof counts;
        error?: string;
      };
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "加载举报列表失败" });
        return;
      }
      setReports(data.reports ?? []);
      setTakedownResources(data.takedownResources ?? []);
      if (data.counts) setCounts(data.counts);
    } finally {
      setLoading(false);
    }
  }, [view, query]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleReportAction = async (
    reportId: string,
    action: "TAKEDOWN" | "DISMISS"
  ) => {
    setBusyId(reportId);
    setBanner(null);
    try {
      const res = await fetch(`/api/review/reports/${reportId}/handle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          handleNote: notesById[reportId] || "",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "处理失败" });
        return;
      }
      setBanner({
        type: "ok",
        text:
          action === "TAKEDOWN"
            ? "已完成核实并将涉事资料秒级下架！"
            : "已驳回该条举报，资料保持原发布状态。",
      });
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleRestoreResource = async (resourceId: string) => {
    setBusyId(resourceId);
    setBanner(null);
    try {
      const res = await fetch(`/api/review/resources/${resourceId}/takedown`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESTORE",
          comment: notesById[resourceId] || "",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "恢复上架失败" });
        return;
      }
      setBanner({
        type: "ok",
        text: "已通过申诉并将资料恢复为公开发布状态！",
      });
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Flag className="h-4 w-4 text-red-500" />
            侵权 / 违规举报与下架申诉处理
          </CardTitle>
          <CardDescription>
            核实侵权或泄密后支持秒级下架（前台检索、预览与下载立即不可访问），并支持对误下架资料进行申诉恢复。
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["PENDING", `待核查 (${counts.pending})`],
                ["RESOLVED", `已核实下架 (${counts.resolved})`],
                ["DISMISSED", `已驳回举报 (${counts.dismissed})`],
                ["TAKEDOWN", `已下架 / 申诉恢复 (${counts.takedown})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setView(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  view === key
                    ? "bg-[var(--primary)] text-white"
                    : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[var(--muted-foreground)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索资料标题、举报原因、说明或举报人..."
              className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] pl-8 pr-3 text-xs outline-none focus:border-[var(--primary)]"
            />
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

      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--muted-foreground)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            正在加载...
          </CardContent>
        </Card>
      ) : view === "TAKEDOWN" ? (
        takedownResources.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-xs text-[var(--muted-foreground)]">
              当前没有处于「已下架」状态的资料。
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {takedownResources.map((item) => (
              <Card key={item.id}>
                <CardContent className="space-y-3 pt-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="text-red-600">
                          已下架 (TAKEDOWN)
                        </Badge>
                        <Badge variant="secondary">{item.course.name}</Badge>
                        <Badge variant="outline">
                          {item.fileExt.toUpperCase()}
                        </Badge>
                      </div>
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="text-[11px] text-[var(--muted-foreground)]">
                        上传者：{item.uploader.nickname}（{item.uploader.email}） · 更新于{" "}
                        {item.updatedAt.slice(0, 10)}
                      </p>
                      {item.reviews[0]?.comment && (
                        <p className="rounded bg-[var(--muted)] px-2 py-1 text-[11px] text-[var(--muted-foreground)]">
                          下架记录：{item.reviews[0].comment}
                        </p>
                      )}
                    </div>
                    <Link
                      href={`/resources/${item.id}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--primary)] hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      后台核对资料
                    </Link>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={notesById[item.id] ?? ""}
                      onChange={(e) =>
                        setNotesById((p) => ({
                          ...p,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder="填写申诉复核说明（选填，例如：已确认原创笔记未侵权）"
                      className="h-8 flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs outline-none focus:border-[var(--primary)]"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => handleRestoreResource(item.id)}
                      className="h-8 gap-1.5 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                    >
                      {busyId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      申诉通过 · 恢复上架
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : reports.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-xs text-[var(--muted-foreground)]">
            当前分类下暂无举报记录。
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {reports.map((rep) => {
            const st = REPORT_STATUS_BADGE[rep.status];
            return (
              <Card key={rep.id}>
                <CardContent className="space-y-3 pt-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={st.variant}>{st.label}</Badge>
                        <Badge variant="outline">
                          <AlertTriangle className="mr-1 h-3 w-3 text-red-500" />
                          {rep.reason}
                        </Badge>
                        <Badge variant="secondary">
                          {rep.resource.course.name}
                        </Badge>
                        {rep.resource.status === "TAKEDOWN" && (
                          <Badge variant="outline" className="text-red-600">
                            资料已下架
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm font-semibold">
                        {rep.resource.title}
                      </p>
                      <p className="text-[11px] text-[var(--muted-foreground)]">
                        举报人：{rep.reporter.nickname}（{rep.reporter.email}） ·{" "}
                        {rep.createdAt.slice(0, 16).replace("T", " ")} · 上传者：
                        {rep.resource.uploader.nickname}
                      </p>
                    </div>

                    <Link
                      href={`/resources/${rep.resourceId}`}
                      target="_blank"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-[11px] font-medium text-[var(--primary)] hover:bg-[var(--muted)]"
                    >
                      <ExternalLink className="h-3 w-3" />
                      打开资料核查
                    </Link>
                  </div>

                  {rep.detail && (
                    <div className="rounded-lg bg-[var(--muted)]/60 p-2.5 text-[var(--foreground)]">
                      举报补充说明：{rep.detail}
                    </div>
                  )}

                  {rep.status === "PENDING" ? (
                    <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={notesById[rep.id] ?? ""}
                        onChange={(e) =>
                          setNotesById((p) => ({
                            ...p,
                            [rep.id]: e.target.value,
                          }))
                        }
                        placeholder="填写处理备注（选填）"
                        className="h-8 flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs outline-none focus:border-[var(--primary)]"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={busyId === rep.id}
                          onClick={() => handleReportAction(rep.id, "TAKEDOWN")}
                          className="h-8 gap-1 bg-red-600 text-xs text-white hover:bg-red-700"
                        >
                          {busyId === rep.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ShieldAlert className="h-3.5 w-3.5" />
                          )}
                          核实并秒级下架
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === rep.id}
                          onClick={() => handleReportAction(rep.id, "DISMISS")}
                          className="h-8 gap-1 text-xs"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          驳回举报
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>
                        处理人：{rep.handler?.nickname ?? "管理员"}
                        {rep.handleNote ? ` · 备注：${rep.handleNote}` : ""}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
