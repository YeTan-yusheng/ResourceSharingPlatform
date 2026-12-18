"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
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
  RESOURCE_TYPE_OPTIONS,
  SEMESTER_OPTIONS,
} from "@/lib/resource-labels";
import type {
  ReviewCourseOption,
  ReviewResourceItem,
} from "./ai-report-card";

const REJECT_PRESETS = [
  "文件模糊或残缺，无法正常阅读",
  "所选课程或资料类型与内容明显不符",
  "包含广告引流二维码或无关推广内容",
  "疑似整本出版教材扫描或未公开泄密试卷",
];

export interface ReviewDecisionPayload {
  action: "APPROVE" | "REJECT";
  comment: string;
  metadata: {
    courseId: string;
    title: string;
    academicYear: string;
    semester: ReviewResourceItem["semester"];
    resourceType: ReviewResourceItem["resourceType"];
    answerType: ReviewResourceItem["answerType"];
    paperType: ReviewResourceItem["paperType"];
    examMode: ReviewResourceItem["examMode"];
    aiSummary: string;
  };
}

export function ReviewDecisionForm({
  selected,
  courses,
  deciding,
  onDecision,
  onTakedown,
}: {
  selected: ReviewResourceItem;
  courses: ReviewCourseOption[];
  deciding: boolean;
  onDecision: (payload: ReviewDecisionPayload) => void;
  onTakedown: (comment: string) => void;
}) {
  // 元信息快捷修订表单（严格不含任课老师）
  const [editCourseId, setEditCourseId] = useState(selected.course.id);
  const [editTitle, setEditTitle] = useState(selected.title);
  const [editYear, setEditYear] = useState(selected.academicYear);
  const [editSemester, setEditSemester] =
    useState<ReviewResourceItem["semester"]>(selected.semester);
  const [editType, setEditType] =
    useState<ReviewResourceItem["resourceType"]>(selected.resourceType);
  const [editAnswerType, setEditAnswerType] =
    useState<ReviewResourceItem["answerType"]>(selected.answerType);
  const [editPaperType, setEditPaperType] =
    useState<ReviewResourceItem["paperType"]>(selected.paperType);
  const [editExamMode, setEditExamMode] =
    useState<ReviewResourceItem["examMode"]>(selected.examMode);
  const [editSummary, setEditSummary] = useState(selected.aiSummary || "");
  const [comment, setComment] = useState("");

  useEffect(() => {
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

  const submitDecision = (action: "APPROVE" | "REJECT") => {
    onDecision({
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
    });
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">
          元信息核对与人工终审（最终决策权归人）
        </CardTitle>
        <CardDescription className="text-xs">
          上传者：{selected.uploader.nickname}（{selected.uploader.email}）· 所属：
          {selected.school.name}
          {selected.campus ? ` · ${selected.campus.name}` : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="text-[var(--muted-foreground)]">资料标题</span>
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
            <span className="text-[var(--muted-foreground)]">资料类型</span>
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
            <span className="text-[var(--muted-foreground)]">答案情况</span>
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
              <span className="text-[var(--muted-foreground)]">卷别</span>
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
              <span className="text-[var(--muted-foreground)]">考试形式</span>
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
              onClick={() => onTakedown(comment.trim())}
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
            onClick={() => submitDecision("REJECT")}
            className="gap-1.5 border-red-300 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/30"
          >
            <XCircle className="h-4 w-4" />
            驳回
          </Button>
          <Button
            type="button"
            disabled={deciding}
            onClick={() => submitDecision("APPROVE")}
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
                  [{rev.stage === "AI" ? "AI初审" : "人工终审"}] {rev.decision}{" "}
                  · {rev.comment || "无批注"}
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
  );
}
