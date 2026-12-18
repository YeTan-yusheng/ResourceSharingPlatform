"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  RESOURCE_TYPE_LABELS,
  SEMESTER_LABELS,
  formatFileSize,
} from "@/lib/resource-labels";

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

export function MyUploadsList({ items }: { items: MyUploadItem[] }) {
  if (items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">还没有上传过资料</CardTitle>
          <CardDescription>
            点击上方「上传新资料」，分享你的期末真题、回忆卷或复习笔记。
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-2.5">
      {items.map((item) => {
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
                  <span>{item.previewReady ? "预览已就绪" : "待生成预览"}</span>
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
  );
}
