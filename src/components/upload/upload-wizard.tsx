"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileCheck2,
  FileText,
  FileUp,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  UploadCloud,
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
import type { CatalogSchool } from "@/lib/catalog";
import {
  ANSWER_TYPE_OPTIONS,
  RESOURCE_TYPE_LABELS,
  RESOURCE_TYPE_OPTIONS,
  SEMESTER_LABELS,
  SEMESTER_OPTIONS,
  formatFileSize,
} from "@/lib/resource-labels";
import { cn } from "@/lib/utils";

export interface MyUploadItem {
  id: string;
  title: string;
  academicYear: string;
  semester: keyof typeof SEMESTER_LABELS;
  resourceType: keyof typeof RESOURCE_TYPE_LABELS;
  fileExt: string;
  fileSize: number;
  pageCount: number | null;
  previewReady: boolean;
  status: "PENDING" | "AI_REVIEWING" | "PUBLISHED" | "REJECTED" | "TAKEDOWN";
  createdAt: string;
  course: { id: string; name: string; code: string; isApproved: boolean };
  latestReview: {
    stage: string;
    decision: string;
    comment: string | null;
  } | null;
}

const STATUS_BADGE: Record<
  MyUploadItem["status"],
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  PENDING: { label: "待审核", variant: "secondary" },
  AI_REVIEWING: { label: "初审中", variant: "secondary" },
  PUBLISHED: { label: "已发布", variant: "default" },
  REJECTED: { label: "已驳回", variant: "outline" },
  TAKEDOWN: { label: "已下架", variant: "outline" },
};

const YEAR_PRESETS = [
  "2025-2026",
  "2024-2025",
  "2023-2024",
  "2022-2023",
  "历年汇总",
];

function stripExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx > 0 ? name.slice(0, idx) : name;
}

function getExt(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : "";
}

export function UploadWizard({
  schools,
  initialUploads,
  maxUploadMb,
  defaultSchoolId,
  defaultCampusId,
  defaultMajorId,
}: {
  schools: CatalogSchool[];
  initialUploads: MyUploadItem[];
  maxUploadMb: number;
  defaultSchoolId: string | null;
  defaultCampusId: string | null;
  defaultMajorId: string | null;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<"upload" | "mine">("upload");
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: 文件状态
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState("");

  // Step 2: 课程选择或新课申请
  const firstSchool =
    schools.find((s) => s.id === defaultSchoolId) ?? schools[0];
  const [schoolId, setSchoolId] = useState(firstSchool?.id ?? "");
  const [campusId, setCampusId] = useState(defaultCampusId ?? "ALL");
  const [majorId, setMajorId] = useState(defaultMajorId ?? "ALL");
  const [courseFilter, setCourseFilter] = useState("");
  const [courseId, setCourseId] = useState("");
  const [requestNewCourse, setRequestNewCourse] = useState(false);
  const [newCourseName, setNewCourseName] = useState("");
  const [newCourseAliases, setNewCourseAliases] = useState("");
  const [newCourseIsPublicBase, setNewCourseIsPublicBase] = useState(false);

  // Step 3: 元数据（无任课老师）
  const [title, setTitle] = useState("");
  const [academicYear, setAcademicYear] = useState("2024-2025");
  const [semester, setSemester] = useState("FIRST");
  const [resourceType, setResourceType] = useState("FINAL_EXAM");
  const [answerType, setAnswerType] = useState("STUDENT");
  const [paperType, setPaperType] = useState("GENERAL");
  const [examMode, setExamMode] = useState("CLOSED_BOOK");
  const [description, setDescription] = useState("");
  const [agreed, setAgreed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [dupResource, setDupResource] = useState<{
    id: string;
    title: string;
    status: string;
  } | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<{
    id?: string;
    title: string;
    previewReady: boolean;
    previewPending: boolean;
    courseRequestCreated: boolean;
  } | null>(null);

  const [myUploads, setMyUploads] = useState<MyUploadItem[]>(initialUploads);

  const activeSchool = useMemo(
    () => schools.find((s) => s.id === schoolId) ?? schools[0],
    [schools, schoolId]
  );

  const availableMajors = useMemo(() => {
    if (!activeSchool) return [];
    if (campusId === "ALL") return activeSchool.majors;
    return activeSchool.majors.filter(
      (m) => !m.campusId || m.campusId === campusId
    );
  }, [activeSchool, campusId]);

  const filteredCourses = useMemo(() => {
    if (!activeSchool) return [];
    const kw = courseFilter.trim().toLowerCase();
    return activeSchool.courses.filter((c) => {
      if (campusId !== "ALL" && c.campusId && c.campusId !== campusId) {
        return false;
      }
      if (majorId !== "ALL" && !c.majorIds.includes(majorId)) {
        return false;
      }
      if (kw) {
        const hitName = c.name.toLowerCase().includes(kw);
        const hitCode = c.code.toLowerCase().includes(kw);
        const hitAlias = c.aliases.some((a) => a.toLowerCase().includes(kw));
        if (!hitName && !hitCode && !hitAlias) return false;
      }
      return true;
    });
  }, [activeSchool, campusId, majorId, courseFilter]);

  const totalBytes = useMemo(
    () => files.reduce((sum, f) => sum + f.size, 0),
    [files]
  );

  const isImageMode =
    files.length > 0 &&
    files.every((f) => ["jpg", "jpeg", "png"].includes(getExt(f.name)));

  const handleFilesSelected = (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return;
    setFileError("");

    const list = Array.from(incoming);
    const allImages = list.every((f) =>
      ["jpg", "jpeg", "png"].includes(getExt(f.name))
    );
    const singleDoc =
      list.length === 1 &&
      ["pdf", "docx", "pptx", "md", "markdown"].includes(getExt(list[0].name));

    if (!allImages && !singleDoc) {
      setFileError(
        "请上传 1 份 PDF / DOCX / PPTX / MD 文档，或选择多张 JPG / PNG 图片集（勿混传）"
      );
      return;
    }

    if (allImages && list.length > 30) {
      setFileError("图片集单次最多选择 30 张图片");
      return;
    }

    const sizeSum = list.reduce((s, f) => s + f.size, 0);
    if (sizeSum > maxUploadMb * 1024 * 1024) {
      setFileError(`文件总大小不能超过 ${maxUploadMb} MB`);
      return;
    }

    setFiles(list);
    if (!title.trim()) {
      setTitle(
        allImages && list.length > 1
          ? "期末试卷扫描件"
          : stripExtension(list[0].name).slice(0, 120)
      );
    }
  };

  const moveFile = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= files.length) return;
    const copy = [...files];
    const [target] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, target);
    setFiles(copy);
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const refreshMyUploads = async () => {
    const res = await fetch("/api/resources/mine", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { items: MyUploadItem[] };
      setMyUploads(data.items);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    setDupResource(null);

    if (!agreed) {
      setSubmitError("请先勾选合规承诺声明");
      return;
    }

    setSubmitting(true);
    try {
      const form = new FormData();
      for (const f of files) {
        form.append("files", f);
      }
      form.append("schoolId", schoolId);
      if (campusId !== "ALL") form.append("campusId", campusId);
      if (majorId !== "ALL") form.append("majorId", majorId);

      if (requestNewCourse) {
        form.append("requestNewCourse", "true");
        form.append("newCourseName", newCourseName.trim());
        form.append("newCourseAliases", newCourseAliases.trim());
        form.append(
          "newCourseIsPublicBase",
          newCourseIsPublicBase ? "true" : "false"
        );
      } else {
        form.append("courseId", courseId);
      }

      form.append("title", title.trim());
      form.append("academicYear", academicYear.trim());
      form.append("semester", semester);
      form.append("resourceType", resourceType);
      form.append("answerType", answerType);
      form.append("paperType", paperType);
      form.append("examMode", examMode);
      form.append("description", description.trim());

      const res = await fetch("/api/resources/upload", {
        method: "POST",
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        existingResource?: { id: string; title: string; status: string };
        resource?: { id?: string; title: string };
        previewReady?: boolean;
        previewPending?: boolean;
        courseRequestCreated?: boolean;
      };

      if (!res.ok) {
        setSubmitError(data.error || "上传失败，请检查表单信息");
        if (data.existingResource) {
          setDupResource(data.existingResource);
        }
        return;
      }

      setSubmitSuccess({
        id: data.resource?.id,
        title: data.resource?.title ?? title.trim(),
        previewReady: Boolean(data.previewReady),
        previewPending: Boolean(data.previewPending),
        courseRequestCreated: Boolean(data.courseRequestCreated),
      });
      setFiles([]);
      setTitle("");
      setDescription("");
      setAgreed(false);
      await refreshMyUploads();
      router.refresh();
    } catch {
      setSubmitError("网络请求异常，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 顶部 Tab */}
      <div className="inline-flex w-full rounded-xl border border-[var(--border)] bg-[var(--card)] p-1 sm:w-auto">
        <button
          type="button"
          onClick={() => setTab("upload")}
          className={cn(
            "flex-1 sm:flex-none rounded-lg px-4 py-2 text-xs font-medium transition-colors",
            tab === "upload"
              ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
              : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          )}
        >
          上传新资料
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("mine");
            void refreshMyUploads();
          }}
          className={cn(
            "flex-1 sm:flex-none rounded-lg px-4 py-2 text-xs font-medium transition-colors",
            tab === "mine"
              ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
              : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          )}
        >
          我的上传记录（{myUploads.length}）
        </button>
      </div>

      {tab === "mine" ? (
        myUploads.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">还没有上传过资料</CardTitle>
              <CardDescription>
                点击上方「上传新资料」，分享你的期末真题、回忆卷或复习笔记。
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="space-y-2.5">
            {myUploads.map((item) => {
              const badge = STATUS_BADGE[item.status];
              return (
                <Link
                  key={item.id}
                  href={`/resources/${item.id}`}
                  className="group block"
                >
                  <Card className="transition-colors group-hover:border-[var(--primary)]/50">
                    <CardHeader className="pb-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                          <Badge variant="outline">
                            {RESOURCE_TYPE_LABELS[item.resourceType]}
                          </Badge>
                          <Badge variant="secondary">{item.course.name}</Badge>
                          {!item.course.isApproved && (
                            <Badge variant="outline" className="text-[10px]">
                              新课待审
                            </Badge>
                          )}
                        </div>
                        <span className="text-[11px] text-[var(--muted-foreground)]">
                          {item.createdAt.slice(0, 10)}
                        </span>
                      </div>
                      <CardTitle className="flex items-center justify-between gap-2 pt-1 text-sm group-hover:text-[var(--primary)]">
                        <span className="min-w-0">{item.title}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted-foreground)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--primary)]" />
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-0 text-[11px] text-[var(--muted-foreground)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>
                          {item.academicYear} · {SEMESTER_LABELS[item.semester]}
                        </span>
                        <span>·</span>
                        <span>
                          {item.fileExt.toUpperCase()} · {formatFileSize(item.fileSize)}
                        </span>
                        {item.pageCount && (
                          <>
                            <span>·</span>
                            <span>{item.pageCount} 页</span>
                          </>
                        )}
                        <span>·</span>
                        <span>
                          {item.previewReady ? "预览已就绪" : "待生成预览"}
                        </span>
                      </div>
                      {item.status === "REJECTED" && item.latestReview?.comment && (
                        <span className="text-red-600 dark:text-red-400">
                          驳回原因：{item.latestReview.comment}
                        </span>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )
      ) : submitSuccess ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
              资料已提交至审核队列
            </CardTitle>
            <CardDescription>
              《{submitSuccess.title}》已完成安全预检与 SHA-256 去重校验，当前处于「待审核」状态。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-[var(--muted-foreground)]">
            <div className="rounded-xl bg-[var(--muted)] p-3 space-y-1">
              <p>
                • 在线预览状态：
                {submitSuccess.previewReady
                  ? "在线预览已就绪"
                  : submitSuccess.previewPending
                    ? "已保存原文件（Office 预览转换器暂未连接，后续可补转）"
                    : "待处理"}
              </p>
              {submitSuccess.courseRequestCreated && (
                <p>• 你申请的新课程已随本资料一并进入审核台。</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {submitSuccess.id && (
                <Link href={`/resources/${submitSuccess.id}`}>
                  <Button type="button" size="sm">
                    查看资料详情
                  </Button>
                </Link>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setSubmitSuccess(null);
                  setStep(1);
                }}
              >
                继续上传下一份
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setSubmitSuccess(null);
                  setTab("mine");
                }}
              >
                查看我的上传记录
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <FileUp className="h-4 w-4 text-[var(--primary)]" />
                上传学习资料
              </CardTitle>
              <Badge variant="outline">步骤 {step} / 3</Badge>
            </div>
            {/* 进度条 */}
            <div className="grid grid-cols-3 gap-1.5 pt-2">
              {[
                { num: 1, label: "1. 选择文件" },
                { num: 2, label: "2. 选择课程" },
                { num: 3, label: "3. 标注提交" },
              ].map((s) => (
                <div
                  key={s.num}
                  className={cn(
                    "rounded-lg px-2 py-1.5 text-center text-[11px] font-medium transition-colors",
                    step === s.num
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                      : step > s.num
                        ? "bg-[var(--primary)]/15 text-[var(--primary)]"
                        : "bg-[var(--muted)] text-[var(--muted-foreground)]"
                  )}
                >
                  {s.label}
                </div>
              ))}
            </div>
          </CardHeader>

          <CardContent>
            {step === 1 && (
              <div className="space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.pptx,.md,.markdown,.jpg,.jpeg,.png"
                  className="hidden"
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
                    e.target.value = "";
                  }}
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--background)] px-4 py-8 text-center transition-colors hover:border-[var(--primary)]"
                >
                  <UploadCloud className="h-8 w-8 text-[var(--primary)]" />
                  <p className="text-sm font-medium">
                    点击选择 PDF / Word / PPT / Markdown，或试卷照片集
                  </p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    支持单份 .pdf / .docx / .pptx / .md，或最多 30 张 .jpg / .png（自动合并为 PDF），总大小 ≤ {maxUploadMb} MB
                  </p>
                </button>

                {fileError && (
                  <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                    {fileError}
                  </div>
                )}

                {files.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-[var(--border)] p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium inline-flex items-center gap-1.5">
                        {isImageMode ? (
                          <ImageIcon className="h-3.5 w-3.5 text-[var(--primary)]" />
                        ) : (
                          <FileText className="h-3.5 w-3.5 text-[var(--primary)]" />
                        )}
                        已选 {files.length} 个文件（共 {formatFileSize(totalBytes)}）
                      </span>
                      {isImageMode && (
                        <span className="text-[11px] text-[var(--muted-foreground)]">
                          可调整合并页序
                        </span>
                      )}
                    </div>

                    <div className="divide-y divide-[var(--border)]">
                      {files.map((f, idx) => (
                        <div
                          key={`${f.name}-${idx}`}
                          className="flex items-center justify-between gap-2 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {isImageMode ? `第 ${idx + 1} 页 · ` : ""}
                              {f.name}
                            </p>
                            <p className="text-[11px] text-[var(--muted-foreground)]">
                              {formatFileSize(f.size)}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {isImageMode && files.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveFile(idx, -1)}
                                  aria-label="上移"
                                  className="rounded p-1 hover:bg-[var(--muted)] disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === files.length - 1}
                                  onClick={() => moveFile(idx, 1)}
                                  aria-label="下移"
                                  className="rounded p-1 hover:bg-[var(--muted)] disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => removeFile(idx)}
                              aria-label="移除文件"
                              className="rounded p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end">
                  <Button
                    type="button"
                    disabled={files.length === 0}
                    onClick={() => setStep(2)}
                    className="gap-1.5"
                  >
                    下一步：选择课程
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <label className="flex flex-col gap-1 text-xs">
                    <span className="text-[var(--muted-foreground)]">学校</span>
                    <select
                      value={schoolId}
                      onChange={(e) => {
                        setSchoolId(e.target.value);
                        setCampusId("ALL");
                        setMajorId("ALL");
                        setCourseId("");
                      }}
                      className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                    >
                      {schools.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <span className="text-[var(--muted-foreground)]">校区</span>
                    <select
                      value={campusId}
                      onChange={(e) => {
                        setCampusId(e.target.value);
                        setMajorId("ALL");
                      }}
                      className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                    >
                      <option value="ALL">全部校区</option>
                      {activeSchool?.campuses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <span className="text-[var(--muted-foreground)]">专业</span>
                    <select
                      value={majorId}
                      onChange={(e) => setMajorId(e.target.value)}
                      className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                    >
                      <option value="ALL">全部专业</option>
                      {availableMajors.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {!requestNewCourse ? (
                  <div className="space-y-2.5">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
                      <input
                        type="search"
                        value={courseFilter}
                        onChange={(e) => setCourseFilter(e.target.value)}
                        placeholder="输入课程名或简称快速筛选（如：高数、数构、计网）"
                        className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] pl-9 pr-3 text-xs outline-none focus:border-[var(--primary)]"
                      />
                    </div>

                    <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                      {filteredCourses.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setCourseId(c.id)}
                          className={cn(
                            "flex items-center justify-between rounded-xl border p-2.5 text-left transition-colors",
                            courseId === c.id
                              ? "border-[var(--primary)] bg-[var(--primary)]/10"
                              : "border-[var(--border)] hover:bg-[var(--muted)]"
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium">
                              {c.name}
                            </p>
                            <p className="truncate text-[11px] text-[var(--muted-foreground)]">
                              {c.code} · {c.isPublicBase ? "公共基础课" : "专业课"}
                            </p>
                          </div>
                          {courseId === c.id && (
                            <FileCheck2 className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                          )}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setRequestNewCourse(true)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      找不到对应课程？申请补充新课程
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">
                        申请补充新课程（随资料一并审核）
                      </span>
                      <button
                        type="button"
                        onClick={() => setRequestNewCourse(false)}
                        className="text-xs text-[var(--primary)] hover:underline"
                      >
                        返回选择已有课程
                      </button>
                    </div>

                    <label className="flex flex-col gap-1 text-xs">
                      <span className="text-[var(--muted-foreground)]">
                        新课程名称 *
                      </span>
                      <input
                        type="text"
                        maxLength={60}
                        value={newCourseName}
                        onChange={(e) => setNewCourseName(e.target.value)}
                        placeholder="如：编译原理"
                        className="h-9 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs outline-none focus:border-[var(--primary)]"
                      />
                    </label>

                    <label className="flex flex-col gap-1 text-xs">
                      <span className="text-[var(--muted-foreground)]">
                        常用简称别名（选填，逗号分隔）
                      </span>
                      <input
                        type="text"
                        value={newCourseAliases}
                        onChange={(e) => setNewCourseAliases(e.target.value)}
                        placeholder="如：编译, 编译原理"
                        className="h-9 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs outline-none focus:border-[var(--primary)]"
                      />
                    </label>

                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={newCourseIsPublicBase}
                        onChange={(e) =>
                          setNewCourseIsPublicBase(e.target.checked)
                        }
                      />
                      <span>属于全校公共基础课</span>
                    </label>
                  </div>
                )}

                <div className="flex justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(1)}
                    className="gap-1.5"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    上一步
                  </Button>
                  <Button
                    type="button"
                    disabled={
                      requestNewCourse ? !newCourseName.trim() : !courseId
                    }
                    onClick={() => setStep(3)}
                    className="gap-1.5"
                  >
                    下一步：标注元数据
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {step === 3 && (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {submitError && (
                  <div className="space-y-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                    <p>{submitError}</p>
                    {dupResource && dupResource.status === "PUBLISHED" && (
                      <Link
                        href={`/resources/${dupResource.id}`}
                        className="inline-block font-medium underline"
                      >
                        查看已存在的资料：《{dupResource.title}》
                      </Link>
                    )}
                  </div>
                )}

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium">资料标题 *</span>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="如：2024-2025学年第一学期高等数学（上）期末真题"
                    className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-sm outline-none focus:border-[var(--primary)]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <label className="flex flex-col gap-1 text-xs">
                    <span className="text-[var(--muted-foreground)]">学年 *</span>
                    <select
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                      className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                    >
                      {YEAR_PRESETS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <span className="text-[var(--muted-foreground)]">学期 *</span>
                    <select
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                    >
                      {SEMESTER_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="col-span-2 sm:col-span-1 flex flex-col gap-1 text-xs">
                    <span className="text-[var(--muted-foreground)]">
                      资料类型 *
                    </span>
                    <select
                      value={resourceType}
                      onChange={(e) => setResourceType(e.target.value)}
                      className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                    >
                      {RESOURCE_TYPE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <label className="flex flex-col gap-1 text-xs">
                    <span className="text-[var(--muted-foreground)]">
                      答案情况
                    </span>
                    <select
                      value={answerType}
                      onChange={(e) => setAnswerType(e.target.value)}
                      className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                    >
                      {ANSWER_TYPE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <span className="text-[var(--muted-foreground)]">
                      试卷卷别
                    </span>
                    <select
                      value={paperType}
                      onChange={(e) => setPaperType(e.target.value)}
                      className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                    >
                      <option value="GENERAL">通用卷</option>
                      <option value="A">A卷</option>
                      <option value="B">B卷</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <span className="text-[var(--muted-foreground)]">
                      考试形式
                    </span>
                    <select
                      value={examMode}
                      onChange={(e) => setExamMode(e.target.value)}
                      className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                    >
                      <option value="CLOSED_BOOK">闭卷</option>
                      <option value="OPEN_BOOK">开卷</option>
                      <option value="COMPUTER">上机考试</option>
                      <option value="NOT_APPLICABLE">非考试资料</option>
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-[var(--muted-foreground)]">
                    补充说明（选填）
                  </span>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="可补充试卷考查范围、清晰度说明或复习建议"
                    className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-2.5 text-xs outline-none focus:border-[var(--primary)]"
                  />
                </label>

                <label className="flex items-start gap-2 rounded-xl bg-[var(--muted)] p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span className="text-[var(--muted-foreground)] leading-relaxed">
                    我承诺上传内容为学习回忆版试题、个人复习笔记或公开课件，不包含整本盗版扫描教材、未公开泄密考卷或违规引流广告。
                  </span>
                </label>

                <div className="flex justify-between pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(2)}
                    className="gap-1.5"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    上一步
                  </Button>
                  <Button
                    type="submit"
                    disabled={submitting || !agreed}
                    className="gap-1.5"
                  >
                    {submitting ? (
                      <>
                        <Clock className="h-4 w-4 animate-spin" />
                        正在校验并上传...
                      </>
                    ) : (
                      <>
                        <UploadCloud className="h-4 w-4" />
                        提交至审核队列
                      </>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
