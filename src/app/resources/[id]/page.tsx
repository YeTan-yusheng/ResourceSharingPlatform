import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Download,
  Eye,
  Sparkles,
  User as UserIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ResourceDownloadAction } from "@/components/resources/resource-download-action";
import { ResourceReportAction } from "@/components/resources/resource-report-action";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessResource } from "@/lib/resource-access";
import {
  ANSWER_TYPE_LABELS,
  EXAM_MODE_LABELS,
  PAPER_TYPE_LABELS,
  RESOURCE_TYPE_LABELS,
  SEMESTER_LABELS,
  formatFileSize,
} from "@/lib/resource-labels";

const RESOURCE_STATUS_LABELS: Record<string, string> = {
  PENDING: "待审核",
  AI_REVIEWING: "AI 初审中",
  PUBLISHED: "已发布",
  REJECTED: "已驳回",
  TAKEDOWN: "已下架",
};

export const dynamic = "force-dynamic";

export default async function ResourceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [user, resource] = await Promise.all([
    getCurrentUser(),
    prisma.resource.findUnique({
      where: { id },
      include: {
        school: { select: { id: true, code: true, name: true } },
        campus: { select: { id: true, code: true, name: true } },
        course: {
          select: {
            id: true,
            code: true,
            name: true,
            isPublicBase: true,
            majors: {
              select: { major: { select: { id: true, name: true } } },
            },
          },
        },
        uploader: { select: { id: true, nickname: true } },
      },
    }),
  ]);

  if (!resource || !canAccessResource(resource, user)) {
    notFound();
  }

  // 仅已发布资料非阻塞递增浏览量，避免拖慢页面渲染与返回速度
  if (resource.status === "PUBLISHED") {
    void prisma.resource
      .update({
        where: { id: resource.id },
        data: { viewCount: { increment: 1 } },
      })
      .catch(() => null);
  }

  const related = await prisma.resource.findMany({
    where: {
      courseId: resource.course.id,
      status: "PUBLISHED",
      id: { not: resource.id },
    },
    orderBy: [{ downloadCount: "desc" }, { createdAt: "desc" }],
    take: 4,
    select: {
      id: true,
      title: true,
      academicYear: true,
      semester: true,
      resourceType: true,
      answerType: true,
      downloadCount: true,
    },
  });

  const publishedDate = (resource.publishedAt ?? resource.createdAt)
    .toISOString()
    .slice(0, 10);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回资源检索
        </Link>
        <Link
          href={`/courses/${resource.course.id}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline"
        >
          <BookOpen className="h-3.5 w-3.5" />
          查看《{resource.course.name}》全部资料
        </Link>
      </div>

      {/* 主详情卡片 */}
      <Card>
        <CardHeader className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge>{RESOURCE_TYPE_LABELS[resource.resourceType]}</Badge>
            <Badge variant="secondary">{resource.course.name}</Badge>
            <Badge variant="outline">
              {ANSWER_TYPE_LABELS[resource.answerType]}
            </Badge>
            <Badge variant="outline">
              {PAPER_TYPE_LABELS[resource.paperType]}
            </Badge>
            {resource.examMode !== "NOT_APPLICABLE" && (
              <Badge variant="outline">
                {EXAM_MODE_LABELS[resource.examMode]}
              </Badge>
            )}
          </div>
          <CardTitle className="text-lg leading-snug">
            {resource.title}
          </CardTitle>
          {resource.description && (
            <CardDescription className="text-sm">
              {resource.description}
            </CardDescription>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          {/* 结构化元数据网格（严格不含任课老师） */}
          <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[var(--muted)] p-3 text-xs sm:grid-cols-4">
            <div>
              <p className="text-[var(--muted-foreground)]">所属学校/校区</p>
              <p className="mt-0.5 font-medium">
                {resource.school.name}
                {resource.campus ? ` · ${resource.campus.name}` : " · 全校通用"}
              </p>
            </div>
            <div>
              <p className="text-[var(--muted-foreground)]">学年学期</p>
              <p className="mt-0.5 font-medium inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {resource.academicYear} · {SEMESTER_LABELS[resource.semester]}
              </p>
            </div>
            <div>
              <p className="text-[var(--muted-foreground)]">文件信息</p>
              <p className="mt-0.5 font-medium">
                {resource.fileExt.toUpperCase()} · {formatFileSize(resource.fileSize)}
                {resource.pageCount ? ` · ${resource.pageCount} 页` : ""}
              </p>
            </div>
            <div>
              <p className="text-[var(--muted-foreground)]">上传者 / 发布日期</p>
              <p className="mt-0.5 font-medium inline-flex items-center gap-1">
                <UserIcon className="h-3 w-3" />
                {resource.uploader.nickname} · {publishedDate}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted-foreground)]">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" />
              浏览 {resource.viewCount + 1} 次
            </span>
            <span className="inline-flex items-center gap-1">
              <Download className="h-3.5 w-3.5" />
              下载 {resource.downloadCount} 次
            </span>
            <span>文件名：{resource.originalFileName}</span>
          </div>

          {/* 未发布提示条（上传者或管理员预览待审资料时展示） */}
          {resource.status !== "PUBLISHED" && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
              当前资料状态为「{RESOURCE_STATUS_LABELS[resource.status] ?? resource.status}」，仅上传者本人与管理员可见，支持在线预览核对。
            </div>
          )}

          {/* 操作按钮（M5 预览批注 + M6 限量下载已上线） */}
          <div className="space-y-3 pt-1">
            <ResourceDownloadAction
              resourceId={resource.id}
              previewHref={`/resources/${resource.id}/read`}
              hasPreview={
                Boolean(resource.previewPdfKey) || resource.fileExt === "md"
              }
            />
            {resource.status === "PUBLISHED" && (
              <div>
                <ResourceReportAction
                  resourceId={resource.id}
                  resourceTitle={resource.title}
                />
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* AI 摘要卡片 */}
      {resource.aiSummary && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-sm">
              <Sparkles className="h-4 w-4 text-[var(--primary)]" />
              资料内容摘要
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-[var(--muted-foreground)] leading-relaxed">
            {resource.aiSummary}
          </CardContent>
        </Card>
      )}

      {/* 同课程推荐 */}
      {related.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">同课程相关资料</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2.5 sm:grid-cols-2">
            {related.map((rel) => (
              <Link
                key={rel.id}
                href={`/resources/${rel.id}`}
                className="rounded-xl border border-[var(--border)] p-3 transition-colors hover:border-[var(--primary)]/50"
              >
                <div className="flex flex-wrap items-center gap-1.5 pb-1">
                  <Badge variant="secondary" className="text-[10px]">
                    {RESOURCE_TYPE_LABELS[rel.resourceType]}
                  </Badge>
                  <Badge variant="outline" className="text-[10px]">
                    {ANSWER_TYPE_LABELS[rel.answerType]}
                  </Badge>
                </div>
                <p className="line-clamp-1 text-xs font-medium">{rel.title}</p>
                <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                  {rel.academicYear} · {SEMESTER_LABELS[rel.semester]} · 下载 {rel.downloadCount} 次
                </p>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
