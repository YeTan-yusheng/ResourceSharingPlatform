import Link from "next/link";
import { BookMarked, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  MyNotesManager,
  type ManagedAnnotationItem,
  type ManagedNoteItem,
} from "@/components/notes/my-notes-manager";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function MyNotesPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="py-4">
        <Card className="mx-auto max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <BookMarked className="h-5 w-5 text-[var(--primary)]" />
              我的批注与笔记
            </CardTitle>
            <CardDescription>
              登录后可集中检索、复习并导出你在各份 PDF 资料中记录的划词高亮、坐标图钉与 Markdown/KaTeX 笔记。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/login?next=/notes">
              <Button className="w-full gap-1.5">
                <LogIn className="h-4 w-4" />
                登录后查看我的笔记
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [notes, annotations] = await Promise.all([
    prisma.resourceNote.findMany({
      where: { userId: user.id },
      orderBy: [{ updatedAt: "desc" }],
      include: {
        resource: {
          select: {
            id: true,
            title: true,
            academicYear: true,
            semester: true,
            resourceType: true,
            course: { select: { id: true, code: true, name: true } },
          },
        },
      },
    }),
    prisma.resourceAnnotation.findMany({
      where: { userId: user.id },
      orderBy: [{ updatedAt: "desc" }],
      include: {
        resource: {
          select: {
            id: true,
            title: true,
            academicYear: true,
            semester: true,
            resourceType: true,
            course: { select: { id: true, code: true, name: true } },
          },
        },
      },
    }),
  ]);

  const initialNotes: ManagedNoteItem[] = notes.map((n) => ({
    id: n.id,
    resourceId: n.resourceId,
    pageNumber: n.pageNumber,
    title: n.title,
    content: n.content,
    updatedAt: n.updatedAt.toISOString(),
    resource: n.resource,
  }));

  const initialAnnotations: ManagedAnnotationItem[] = annotations.map((a) => ({
    id: a.id,
    resourceId: a.resourceId,
    pageNumber: a.pageNumber,
    type: a.type,
    selectedText: a.selectedText,
    color: a.color,
    content: a.content,
    updatedAt: a.updatedAt.toISOString(),
    resource: a.resource,
  }));

  return (
    <MyNotesManager
      initialNotes={initialNotes}
      initialAnnotations={initialAnnotations}
    />
  );
}
