import { Suspense } from "react";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ResourceExplorer } from "@/components/resources/resource-explorer";
import { getCatalogData, queryPublishedResources } from "@/lib/catalog";

export const dynamic = "force-dynamic";

type SearchParamsInput = Promise<Record<string, string | string[] | undefined>>;

function pickParam(
  sp: Record<string, string | string[] | undefined>,
  key: string
): string | undefined {
  const val = sp[key];
  return typeof val === "string" ? val : undefined;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: SearchParamsInput;
}) {
  const sp = await searchParams;
  let dbReady = true;
  let catalog: Awaited<ReturnType<typeof getCatalogData>> = {
    schools: [],
    academicYears: [],
    hotSearches: [],
  };
  let initialResult: Awaited<ReturnType<typeof queryPublishedResources>> = {
    items: [],
    total: 0,
    page: 1,
    pageSize: 12,
    totalPages: 1,
  };

  try {
    const catData = await getCatalogData();
    const effectiveSchoolCode =
      pickParam(sp, "school") ?? catData.schools[0]?.code;
    const resData = await queryPublishedResources({
      q: pickParam(sp, "q"),
      schoolCode: effectiveSchoolCode,
      campusId: pickParam(sp, "campus"),
      collegeId: pickParam(sp, "college"),
      majorId: pickParam(sp, "major"),
      courseId: pickParam(sp, "course"),
      scope: pickParam(sp, "scope"),
      academicYear: pickParam(sp, "academicYear"),
      semester: pickParam(sp, "semester"),
      resourceType: pickParam(sp, "resourceType"),
      answerType: pickParam(sp, "answerType"),
      sort: pickParam(sp, "sort"),
      page: Number(pickParam(sp, "page")) || 1,
    });
    catalog = catData;
    initialResult = resData;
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
          正在加载学习资源...
        </div>
      }
    >
      <ResourceExplorer
        schools={catalog.schools}
        academicYears={catalog.academicYears}
        hotSearches={catalog.hotSearches}
        initialResources={initialResult.items}
        initialTotal={initialResult.total}
        initialTotalPages={initialResult.totalPages}
      />
    </Suspense>
  );
}
