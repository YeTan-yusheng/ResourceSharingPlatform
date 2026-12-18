export const SEMESTER_LABELS = {
  FIRST: "第一学期",
  SECOND: "第二学期",
  ANY: "不限学期",
} as const;

export const RESOURCE_TYPE_LABELS = {
  FINAL_EXAM: "期末真题",
  FINAL_RECALL: "期末回忆卷",
  MIDTERM_EXAM: "期中试题",
  MOCK_EXAM: "模拟练习卷",
  REVIEW_NOTES: "复习提纲与笔记",
  LAB_REPORT: "实验报告与课设",
  SLIDES: "课件 PPT",
} as const;

export const ANSWER_TYPE_LABELS = {
  NONE: "无答案",
  STUDENT: "学生整理答案",
  OFFICIAL: "官方参考答案",
} as const;

export const PAPER_TYPE_LABELS = {
  A: "A卷",
  B: "B卷",
  GENERAL: "通用卷",
} as const;

export const EXAM_MODE_LABELS = {
  CLOSED_BOOK: "闭卷",
  OPEN_BOOK: "开卷",
  COMPUTER: "上机考试",
  NOT_APPLICABLE: "非考试资料",
} as const;

export const VALID_SEMESTERS = new Set<string>(Object.keys(SEMESTER_LABELS));
export const VALID_RESOURCE_TYPES = new Set<string>(
  Object.keys(RESOURCE_TYPE_LABELS)
);
export const VALID_ANSWER_TYPES = new Set<string>(
  Object.keys(ANSWER_TYPE_LABELS)
);
export const VALID_PAPER_TYPES = new Set<string>(
  Object.keys(PAPER_TYPE_LABELS)
);
export const VALID_EXAM_MODES = new Set<string>(Object.keys(EXAM_MODE_LABELS));

export const ALLOWED_ANNOTATION_COLORS = [
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#ec4899",
  "#8b5cf6",
] as const;

export const SEMESTER_OPTIONS = [
  { value: "FIRST", label: SEMESTER_LABELS.FIRST },
  { value: "SECOND", label: SEMESTER_LABELS.SECOND },
  { value: "ANY", label: SEMESTER_LABELS.ANY },
] as const;

export const RESOURCE_TYPE_OPTIONS = [
  { value: "FINAL_EXAM", label: RESOURCE_TYPE_LABELS.FINAL_EXAM },
  { value: "FINAL_RECALL", label: RESOURCE_TYPE_LABELS.FINAL_RECALL },
  { value: "MIDTERM_EXAM", label: RESOURCE_TYPE_LABELS.MIDTERM_EXAM },
  { value: "MOCK_EXAM", label: RESOURCE_TYPE_LABELS.MOCK_EXAM },
  { value: "REVIEW_NOTES", label: RESOURCE_TYPE_LABELS.REVIEW_NOTES },
  { value: "LAB_REPORT", label: RESOURCE_TYPE_LABELS.LAB_REPORT },
  { value: "SLIDES", label: RESOURCE_TYPE_LABELS.SLIDES },
] as const;

export const ANSWER_TYPE_OPTIONS = [
  { value: "OFFICIAL", label: ANSWER_TYPE_LABELS.OFFICIAL },
  { value: "STUDENT", label: ANSWER_TYPE_LABELS.STUDENT },
  { value: "NONE", label: ANSWER_TYPE_LABELS.NONE },
] as const;

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unitIdx = 0;
  while (value >= 1024 && unitIdx < units.length - 1) {
    value /= 1024;
    unitIdx += 1;
  }
  return `${value >= 10 || unitIdx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIdx]}`;
}
