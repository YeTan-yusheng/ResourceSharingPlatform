export interface NormalizedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ReaderAnnotation {
  id: string;
  resourceId: string;
  pageNumber: number;
  type: "HIGHLIGHT" | "PIN";
  selectedText: string | null;
  posX: number | null;
  posY: number | null;
  rectsJson: NormalizedRect[] | null;
  color: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReaderNote {
  id: string;
  resourceId: string;
  pageNumber: number | null;
  title: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export const ANNOTATION_COLORS = [
  { value: "#f59e0b", label: "琥珀黄" },
  { value: "#10b981", label: "薄荷绿" },
  { value: "#3b82f6", label: "青理蓝" },
  { value: "#ec4899", label: "樱花粉" },
  { value: "#8b5cf6", label: "紫罗兰" },
] as const;

export type ReaderToolMode = "SELECT" | "PIN";
