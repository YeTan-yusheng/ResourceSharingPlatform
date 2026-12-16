import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MarkdownReaderWorkspace } from "@/components/reader/markdown-reader-workspace";
import { PdfReaderWorkspace } from "@/components/reader/pdf-reader-workspace";
import type {
  NormalizedRect,
  ReaderAnnotation,
  ReaderNote,
} from "@/components/reader/types";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAccessibleResource } from "@/lib/resource-access";
import { getStorageAdapter } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function ResourceReadPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { id } = await params;
  const { page } = await searchParams;
  const user = await getCurrentUser();
  const resource = await getAccessibleResource(id, user);

  if (!resource) {
    notFound();
  }

  const isMarkdownPreview = !resource.previewPdfKey && resource.fileExt === "md";

  if (!resource.previewPdfKey && !isMarkdownPreview) {
    return (
      <div className="py-6">
        <Card className="mx-auto max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileWarning className="h-5 w-5 text-amber-500" />
              暂未生成在线预览文件
            </CardTitle>
            <CardDescription>
              该资料尚未生成可在线浏览的预览副本，请返回资料详情页查看其他信息。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href={`/resources/${resource.id}`}>
              <Button variant="outline" size="sm" className="gap-1.5">
                <ArrowLeft className="h-4 w-4" />
                返回资料详情
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  let markdownContent = "";
  if (isMarkdownPreview) {
    try {
      const storage = getStorageAdapter();
      const buf = await storage.getObject(resource.storageKey);
      markdownContent = buf.toString("utf8").replace(/^\uFEFF/, "");
    } catch {
      return (
        <div className="py-6">
          <Card className="mx-auto max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileWarning className="h-5 w-5 text-amber-500" />
                读取 Markdown 文件失败
              </CardTitle>
              <CardDescription>
                暂无法读取该 Markdown 文件内容，请返回详情页或稍后重试。
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link href={`/resources/${resource.id}`}>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <ArrowLeft className="h-4 w-4" />
                  返回资料详情
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      );
    }
  }

  const parsedPage = page ? Number.parseInt(page, 10) : 1;
  const initialPage =
    Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  let initialAnnotations: ReaderAnnotation[] = [];
  let initialNotes: ReaderNote[] = [];

  if (user) {
    const [anns, notes] = await Promise.all([
      prisma.resourceAnnotation.findMany({
        where: { resourceId: resource.id, userId: user.id },
        orderBy: [{ pageNumber: "asc" }, { createdAt: "asc" }],
      }),
      prisma.resourceNote.findMany({
        where: { resourceId: resource.id, userId: user.id },
        orderBy: [{ pageNumber: "asc" }, { updatedAt: "desc" }],
      }),
    ]);

    initialAnnotations = anns.map((a) => ({
      id: a.id,
      resourceId: a.resourceId,
      pageNumber: a.pageNumber,
      type: a.type,
      selectedText: a.selectedText,
      posX: a.posX,
      posY: a.posY,
      rectsJson: Array.isArray(a.rectsJson)
        ? (a.rectsJson as unknown as NormalizedRect[])
        : null,
      color: a.color,
      content: a.content,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    }));

    initialNotes = notes.map((n) => ({
      id: n.id,
      resourceId: n.resourceId,
      pageNumber: n.pageNumber,
      title: n.title,
      content: n.content,
      createdAt: n.createdAt.toISOString(),
      updatedAt: n.updatedAt.toISOString(),
    }));
  }

  if (isMarkdownPreview) {
    return (
      <MarkdownReaderWorkspace
        resourceId={resource.id}
        title={resource.title}
        courseName={resource.course.name}
        content={markdownContent}
        isLoggedIn={Boolean(user)}
        initialNotes={initialNotes}
      />
    );
  }

  return (
    <PdfReaderWorkspace
      resourceId={resource.id}
      title={resource.title}
      courseName={resource.course.name}
      initialPage={initialPage}
      isLoggedIn={Boolean(user)}
      initialAnnotations={initialAnnotations}
      initialNotes={initialNotes}
    />
  );
}
