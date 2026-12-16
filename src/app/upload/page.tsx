import Link from "next/link";
import { FileUp, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  UploadWizard,
  type MyUploadItem,
} from "@/components/upload/upload-wizard";
import { getCurrentUser } from "@/lib/auth";
import { getCatalogData } from "@/lib/catalog";
import { MAX_UPLOAD_SIZE_MB } from "@/lib/file-check";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function UploadPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="py-4">
        <Card className="mx-auto max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <FileUp className="h-5 w-5 text-[var(--primary)]" />
              上传学习资料至公共库
            </CardTitle>
            <CardDescription>
              登录后可上传期末真题、回忆卷、复习笔记或试卷照片集，审核通过后可获得每日下载配额激励。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/login?next=/upload">
              <Button className="w-full gap-1.5">
                <LogIn className="h-4 w-4" />
                登录后继续上传
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [catalog, myRows] = await Promise.all([
    getCatalogData(),
    prisma.resource.findMany({
      where: { uploaderId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        title: true,
        academicYear: true,
        semester: true,
        resourceType: true,
        fileExt: true,
        fileSize: true,
        pageCount: true,
        previewPdfKey: true,
        status: true,
        createdAt: true,
        course: { select: { id: true, name: true, code: true, isApproved: true } },
        reviews: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { stage: true, decision: true, comment: true },
        },
      },
    }),
  ]);

  const initialUploads: MyUploadItem[] = myRows.map((r) => ({
    id: r.id,
    title: r.title,
    academicYear: r.academicYear,
    semester: r.semester,
    resourceType: r.resourceType,
    fileExt: r.fileExt,
    fileSize: r.fileSize,
    pageCount: r.pageCount,
    previewReady: Boolean(r.previewPdfKey) || r.fileExt === "md",
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    course: r.course,
    latestReview: r.reviews[0] ?? null,
  }));

  return (
    <UploadWizard
      schools={catalog.schools}
      initialUploads={initialUploads}
      maxUploadMb={MAX_UPLOAD_SIZE_MB}
      defaultSchoolId={user.schoolId}
      defaultCampusId={user.campusId}
      defaultMajorId={user.majorId}
    />
  );
}
