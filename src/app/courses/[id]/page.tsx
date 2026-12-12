import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Download,
  Eye,
  FileText,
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
import { prisma } from "@/lib/prisma";
import {
  ANSWER_TYPE_LABELS,
  ANSWER_TYPE_OPTIONS,
  PAPER_TYPE_LABELS,
  RESOURCE_TYPE_LABELS,
  RESOURCE_TYPE_OPTIONS,
  SEMESTER_LABELS,
  SEMESTER_OPTIONS,
  formatFileSize,
} from "@/lib/resource-labels";

export const dynamic = "force-dynamic";

export default async function CourseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const yearFilter = typeof sp.academicYear === "string" ? sp.academicYear : "ALL";
  const semesterFilter = typeof sp.semester === "string" ? sp.semester : "ALL";
  const typeFilter = typeof sp.resourceType === "string" ? sp.resourceType : "ALL";
  const answerFilter = typeof sp.answerType === "string" ? sp.answerType : "ALL";

  const [course, allCourseResources] = await Promise.all([
    prisma.course.findUnique({
      where: { id },
      include: {
        school: { select: { name: true } },
        campus: { select: { name: true } },
        majors: { include: { major: { select: { name: true } } } },
      },
    }),
    prisma.resource.findMany({
      where: { courseId: id, status: "PUBLISHED" },
      orderBy: [{ academicYear: "desc" }, { publishedAt: "desc" }],
      select: {
        id: true,
        title: true,
        aiSummary: true,
        description: true,
        academicYear: true,
        semester: true,
        resourceType: true,
        answerType: true,
        paperType: true,
        fileExt: true,
        fileSize: true,
        pageCount: true,
        downloadCount: true,
        viewCount: true,
      },
    }),
  ]);

  if (!course) {
    notFound();
  }

  const years = Array.from(new Set(allCourseResources.map((r) => r.academicYear)));

  const filtered = allCourseResources.filter((r) => {
    if (yearFilter !== "ALL" && r.academicYear !== yearFilter) return false;
    if (semesterFilter !== "ALL" && r.semester !== semesterFilter) return false;
    if (typeFilter !== "ALL" && r.resourceType !== typeFilter) return false;
    if (answerFilter !== "ALL" && r.answerType !== answerFilter) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回资源检索
        </Link>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{course.code}</Badge>
            <Badge variant={course.isPublicBase ? "default" : "outline"}>
              {course.isPublicBase ? "公共基础课" : "专业核心课"}
            </Badge>
            <Badge variant="outline">
              {course.school.name}
              {course.campus ? ` · ${course.campus.name}` : " · 全校通用"}
            </Badge>
            {course.credits !== null && (
              <Badge variant="outline">{course.credits} 学分</Badge>
            )}
          </div>
          <CardTitle className="pt-1 text-lg">{course.name}</CardTitle>
          {course.description && (
            <CardDescription>{course.description}</CardDescription>
          )}
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-1.5 pt-0">
          {course.aliases.map((alias) => (
            <Badge key={alias} variant="outline" className="text-[11px]">
              简称：{alias}
            </Badge>
          ))}
          {course.majors.map((m) => (
            <Badge key={m.majorId} variant="secondary" className="text-[11px]">
              {m.major.name}
            </Badge>
          ))}
        </CardContent>
      </Card>

      {/* 课程内筛选表单 */}
      <Card>
        <CardContent className="pt-4">
          <form method="GET" className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <select
              name="academicYear"
              defaultValue={yearFilter}
              className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
            >
              <option value="ALL">全部学年</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <select
              name="semester"
              defaultValue={semesterFilter}
              className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
            >
              <option value="ALL">全部学期</option>
              {SEMESTER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              name="resourceType"
              defaultValue={typeFilter}
              className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
            >
              <option value="ALL">全部类型</option>
              {RESOURCE_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              name="answerType"
              defaultValue={answerFilter}
              className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
            >
              <option value="ALL">不限答案</option>
              {ANSWER_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <Button type="submit" size="sm" className="col-span-2 sm:col-span-1 h-9">
              应用筛选
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between px-1 text-xs text-[var(--muted-foreground)]">
        <span className="inline-flex items-center gap-1.5">
          <FileText className="h-3.5 w-3.5" />
          共 {filtered.length} 份公开资料
        </span>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">该课程暂无匹配的公开资料</CardTitle>
            <CardDescription>
              欢迎在上传页面贡献真题、回忆卷或复习笔记。
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((item) => (
            <Link
              key={item.id}
              href={`/resources/${item.id}`}
              className="group block"
            >
              <Card className="h-full transition-colors group-hover:border-[var(--primary)]/60">
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge>{RESOURCE_TYPE_LABELS[item.resourceType]}</Badge>
                    <Badge variant="outline">
                      {ANSWER_TYPE_LABELS[item.answerType]}
                    </Badge>
                    <Badge variant="secondary">
                      {PAPER_TYPE_LABELS[item.paperType]}
                    </Badge>
                  </div>
                  <CardTitle className="pt-1 text-sm group-hover:text-[var(--primary)]">
                    {item.title}
                  </CardTitle>
                  {(item.aiSummary || item.description) && (
                    <CardDescription className="line-clamp-2">
                      {item.aiSummary || item.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="flex items-center justify-between pt-0 text-[11px] text-[var(--muted-foreground)]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {item.academicYear} · {SEMESTER_LABELS[item.semester]}
                  </span>
                  <div className="flex items-center gap-2.5">
                    <span>{item.fileExt.toUpperCase()}</span>
                    <span>{formatFileSize(item.fileSize)}</span>
                    <span className="inline-flex items-center gap-0.5">
                      <Eye className="h-3 w-3" />
                      {item.viewCount}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <Download className="h-3 w-3" />
                      {item.downloadCount}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
