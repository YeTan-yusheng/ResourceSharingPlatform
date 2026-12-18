"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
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
import type { AiReviewReport } from "@/lib/ai/review-engine";
import type { AiRuntimeStatus } from "@/lib/site-config";

export interface ReviewCourseOption {
  id: string;
  code: string;
  name: string;
  isApproved: boolean;
}

export interface ReviewRecordItem {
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

export interface ReviewResourceItem {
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

export function RiskBadge({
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

export function AiReportCard({
  selected,
  latestAiReview,
  aiStatus,
  aiRunning,
  onRunAiCheck,
}: {
  selected: ReviewResourceItem;
  latestAiReview: ReviewRecordItem | null;
  aiStatus: AiRuntimeStatus | null;
  aiRunning: boolean;
  onRunAiCheck: () => void;
}) {
  return (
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

            {latestAiReview.aiReportJson.quality_issues?.length > 0 && (
              <div>
                <p className="font-semibold text-amber-600">质量提示</p>
                <ul className="list-disc pl-4 text-[var(--muted-foreground)]">
                  {latestAiReview.aiReportJson.quality_issues.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
            )}

            {latestAiReview.aiReportJson.compliance_warnings?.length > 0 && (
              <div>
                <p className="font-semibold text-red-600">合规警告</p>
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
            aiRunning ||
            !aiStatus?.enabled ||
            !aiStatus?.apiKeyConfigured ||
            (selected.status !== "PENDING" &&
              selected.status !== "AI_REVIEWING")
          }
          onClick={onRunAiCheck}
          className="w-full gap-1.5"
        >
          {aiRunning ? (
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
  );
}
