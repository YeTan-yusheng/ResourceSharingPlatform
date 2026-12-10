import { Suspense } from "react";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CourseBrowser,
  type BrowserSchool,
} from "@/components/resources/course-browser";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let dbReady = true;
  let schools: BrowserSchool[] = [];

  try {
    const rows = await prisma.school.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        campuses: { orderBy: { sortOrder: "asc" } },
        colleges: { orderBy: { sortOrder: "asc" } },
        majors: { orderBy: { sortOrder: "asc" } },
        courses: {
          where: { isApproved: true },
          orderBy: [{ isPublicBase: "desc" }, { code: "asc" }],
          include: {
            majors: { select: { majorId: true } },
            resources: {
              where: { status: "PUBLISHED" },
              select: { resourceType: true },
            },
          },
        },
      },
    });

    schools = rows.map((school) => ({
      id: school.id,
      code: school.code,
      name: school.name,
      shortName: school.shortName,
      campuses: school.campuses.map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        isDefault: c.isDefault,
      })),
      colleges: school.colleges.map((col) => ({
        id: col.id,
        code: col.code,
        name: col.name,
        isPublicBase: col.isPublicBase,
      })),
      majors: school.majors.map((m) => ({
        id: m.id,
        code: m.code,
        name: m.name,
        collegeId: m.collegeId,
        campusId: m.campusId,
      })),
      courses: school.courses.map((course) => ({
        id: course.id,
        code: course.code,
        name: course.name,
        aliases: course.aliases,
        isPublicBase: course.isPublicBase,
        campusId: course.campusId,
        credits: course.credits,
        description: course.description,
        majorIds: course.majors.map((m) => m.majorId),
        resourceCount: course.resources.length,
        resourceTypes: Array.from(
          new Set(course.resources.map((r) => r.resourceType))
        ),
      })),
    }));
  } catch {
    dbReady = false;
  }

  if (!dbReady) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>尚未连接数据库</CardTitle>
          <CardDescription>
            请先确认 PostgreSQL 容器已启动并完成数据库迁移与种子初始化。
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="text-sm text-[var(--muted-foreground)]">
          正在加载课程目录...
        </div>
      }
    >
      <CourseBrowser schools={schools} />
    </Suspense>
  );
}
