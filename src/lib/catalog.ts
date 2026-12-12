import { unstable_cache } from "next/cache";
import type {
  AnswerType,
  Prisma,
  ResourceType,
  Semester,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface CatalogCourse {
  id: string;
  code: string;
  name: string;
  aliases: string[];
  isPublicBase: boolean;
  campusId: string | null;
  credits: number | null;
  description: string | null;
  majorIds: string[];
  resourceCount: number;
}

export interface CatalogSchool {
  id: string;
  code: string;
  name: string;
  shortName: string;
  campuses: { id: string; code: string; name: string; isDefault: boolean }[];
  colleges: { id: string; code: string; name: string; isPublicBase: boolean }[];
  majors: {
    id: string;
    code: string;
    name: string;
    collegeId: string;
    campusId: string | null;
  }[];
  courses: CatalogCourse[];
}

async function fetchCatalogDataUncached(): Promise<{
  schools: CatalogSchool[];
  academicYears: string[];
  hotSearches: string[];
}> {
  const [schoolRows, yearRows, publishedStats] = await Promise.all([
    prisma.school.findMany({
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
            _count: {
              select: {
                resources: { where: { status: "PUBLISHED" } },
              },
            },
          },
        },
      },
    }),
    prisma.resource.findMany({
      where: { status: "PUBLISHED" },
      distinct: ["academicYear"],
      select: { academicYear: true },
      orderBy: { academicYear: "desc" },
    }),
    prisma.resource.findMany({
      where: { status: "PUBLISHED" },
      select: {
        viewCount: true,
        downloadCount: true,
        course: {
          select: { id: true, name: true, aliases: true },
        },
      },
    }),
  ]);

  const schools: CatalogSchool[] = schoolRows.map((school) => ({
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
      resourceCount: course._count.resources,
    })),
  }));

  // 基于已发布资料的浏览/下载热度动态生成热搜词（取课程首简称或课程名，去重前 6 个）
  const heatMap = new Map<string, { label: string; score: number }>();
  for (const row of publishedStats) {
    const label = row.course.aliases[0] || row.course.name;
    const prev = heatMap.get(row.course.id);
    const score = row.viewCount + row.downloadCount * 2;
    heatMap.set(row.course.id, {
      label,
      score: (prev?.score ?? 0) + score,
    });
  }

  const hotSearches: string[] = [];
  const seenLabels = new Set<string>();
  const sortedHot = Array.from(heatMap.values()).sort(
    (a, b) => b.score - a.score
  );
  for (const item of sortedHot) {
    if (!seenLabels.has(item.label)) {
      seenLabels.add(item.label);
      hotSearches.push(item.label);
      if (hotSearches.length >= 6) break;
    }
  }
  if (hotSearches.length < 6) {
    for (const s of schools) {
      for (const c of s.courses) {
        const label = c.aliases[0] || c.name;
        if (!seenLabels.has(label)) {
          seenLabels.add(label);
          hotSearches.push(label);
          if (hotSearches.length >= 6) break;
        }
      }
      if (hotSearches.length >= 6) break;
    }
  }

  return {
    schools,
    academicYears: yearRows.map((y) => y.academicYear),
    hotSearches,
  };
}

export const getCatalogData = unstable_cache(
  fetchCatalogDataUncached,
  ["quthub-catalog-v1"],
  { revalidate: 60, tags: ["catalog"] }
);

export interface ResourceQueryFilters {
  q?: string;
  schoolCode?: string;
  campusId?: string;
  collegeId?: string;
  majorId?: string;
  courseId?: string;
  scope?: string;
  academicYear?: string;
  semester?: string;
  resourceType?: string;
  answerType?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

const VALID_SEMESTERS = new Set<string>(["FIRST", "SECOND", "ANY"]);
const VALID_RESOURCE_TYPES = new Set<string>([
  "FINAL_EXAM",
  "FINAL_RECALL",
  "MIDTERM_EXAM",
  "MOCK_EXAM",
  "REVIEW_NOTES",
  "LAB_REPORT",
  "SLIDES",
]);
const VALID_ANSWER_TYPES = new Set<string>(["NONE", "STUDENT", "OFFICIAL"]);

export async function queryPublishedResources(filters: ResourceQueryFilters) {
  const page = Math.max(1, Number(filters.page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(filters.pageSize) || 12));

  const andClauses: Prisma.ResourceWhereInput[] = [{ status: "PUBLISHED" }];

  if (filters.schoolCode && filters.schoolCode !== "ALL") {
    andClauses.push({ school: { code: filters.schoolCode } });
  }

  if (filters.campusId && filters.campusId !== "ALL") {
    andClauses.push({
      OR: [{ campusId: filters.campusId }, { campusId: null }],
    });
  }

  if (filters.collegeId && filters.collegeId !== "ALL") {
    andClauses.push({
      course: {
        OR: [
          { isPublicBase: true },
          { majors: { some: { major: { collegeId: filters.collegeId } } } },
        ],
      },
    });
  }

  if (filters.majorId && filters.majorId !== "ALL") {
    andClauses.push({
      course: {
        majors: { some: { majorId: filters.majorId } },
      },
    });
  }

  if (filters.courseId && filters.courseId !== "ALL") {
    andClauses.push({ courseId: filters.courseId });
  }

  if (filters.scope === "PUBLIC") {
    andClauses.push({ course: { isPublicBase: true } });
  } else if (filters.scope === "MAJOR") {
    andClauses.push({ course: { isPublicBase: false } });
  }

  if (filters.academicYear && filters.academicYear !== "ALL") {
    andClauses.push({ academicYear: filters.academicYear });
  }

  if (filters.semester && VALID_SEMESTERS.has(filters.semester)) {
    andClauses.push({ semester: filters.semester as Semester });
  }

  if (filters.resourceType && VALID_RESOURCE_TYPES.has(filters.resourceType)) {
    andClauses.push({ resourceType: filters.resourceType as ResourceType });
  }

  if (filters.answerType && VALID_ANSWER_TYPES.has(filters.answerType)) {
    andClauses.push({ answerType: filters.answerType as AnswerType });
  }

  const kw = (filters.q ?? "").trim();
  if (kw) {
    // 通过课程名/代码/简称别名先匹配命中的课程 ID，解决 PostgreSQL String[] 部分子串匹配（如搜 "高数" 命中 "高数上"）
    const matchedCourses = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Course"
      WHERE "isApproved" = true
        AND (
          name ILIKE ${"%" + kw + "%"}
          OR code ILIKE ${"%" + kw + "%"}
          OR EXISTS (
            SELECT 1 FROM unnest(aliases) AS alias
            WHERE alias ILIKE ${"%" + kw + "%"}
          )
        )
    `;
    const matchedCourseIds = matchedCourses.map((c) => c.id);

    const kwOr: Prisma.ResourceWhereInput[] = [
      { title: { contains: kw, mode: "insensitive" } },
      { description: { contains: kw, mode: "insensitive" } },
      { aiSummary: { contains: kw, mode: "insensitive" } },
      { originalFileName: { contains: kw, mode: "insensitive" } },
    ];
    if (matchedCourseIds.length > 0) {
      kwOr.push({ courseId: { in: matchedCourseIds } });
    }
    andClauses.push({ OR: kwOr });
  }

  const where: Prisma.ResourceWhereInput = { AND: andClauses };

  let orderBy: Prisma.ResourceOrderByWithRelationInput[] = [
    { publishedAt: "desc" },
    { createdAt: "desc" },
  ];
  if (filters.sort === "popular") {
    orderBy = [{ downloadCount: "desc" }, { viewCount: "desc" }];
  } else if (filters.sort === "views") {
    orderBy = [{ viewCount: "desc" }, { downloadCount: "desc" }];
  }

  const [total, rows] = await Promise.all([
    prisma.resource.count({ where }),
    prisma.resource.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        title: true,
        description: true,
        aiSummary: true,
        academicYear: true,
        semester: true,
        resourceType: true,
        answerType: true,
        paperType: true,
        examMode: true,
        fileExt: true,
        fileSize: true,
        pageCount: true,
        downloadCount: true,
        viewCount: true,
        publishedAt: true,
        createdAt: true,
        school: { select: { id: true, code: true, name: true } },
        campus: { select: { id: true, code: true, name: true } },
        course: {
          select: {
            id: true,
            code: true,
            name: true,
            aliases: true,
            isPublicBase: true,
          },
        },
        uploader: { select: { id: true, nickname: true } },
      },
    }),
  ]);

  return {
    items: rows.map((r) => ({
      ...r,
      publishedAt: (r.publishedAt ?? r.createdAt).toISOString(),
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export type ResourceListItem = Awaited<
  ReturnType<typeof queryPublishedResources>
>["items"][number];
