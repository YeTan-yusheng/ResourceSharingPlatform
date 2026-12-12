"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Download,
  Eye,
  FileText,
  Filter,
  Flame,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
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
import type { CatalogSchool, ResourceListItem } from "@/lib/catalog";
import {
  ANSWER_TYPE_LABELS,
  ANSWER_TYPE_OPTIONS,
  EXAM_MODE_LABELS,
  PAPER_TYPE_LABELS,
  RESOURCE_TYPE_LABELS,
  RESOURCE_TYPE_OPTIONS,
  SEMESTER_LABELS,
  SEMESTER_OPTIONS,
  formatFileSize,
} from "@/lib/resource-labels";
import { cn } from "@/lib/utils";

export function ResourceExplorer({
  schools,
  academicYears,
  hotSearches,
  initialResources,
  initialTotal,
  initialTotalPages,
}: {
  schools: CatalogSchool[];
  academicYears: string[];
  hotSearches: string[];
  initialResources: ResourceListItem[];
  initialTotal: number;
  initialTotalPages: number;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const defaultSchoolCode = schools[0]?.code ?? "";

  const [viewMode, setViewMode] = useState<"resources" | "courses">(() =>
    searchParams.get("view") === "courses" ? "courses" : "resources"
  );
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [schoolCode, setSchoolCode] = useState(
    () => searchParams.get("school") ?? defaultSchoolCode
  );
  const [campusId, setCampusId] = useState(
    () => searchParams.get("campus") ?? "ALL"
  );
  const [collegeId, setCollegeId] = useState(
    () => searchParams.get("college") ?? "ALL"
  );
  const [majorId, setMajorId] = useState(
    () => searchParams.get("major") ?? "ALL"
  );
  const [courseId, setCourseId] = useState(
    () => searchParams.get("course") ?? "ALL"
  );
  const [scope, setScope] = useState<"ALL" | "PUBLIC" | "MAJOR">(() => {
    const v = searchParams.get("scope");
    return v === "PUBLIC" || v === "MAJOR" ? v : "ALL";
  });
  const [academicYear, setAcademicYear] = useState(
    () => searchParams.get("academicYear") ?? "ALL"
  );
  const [semester, setSemester] = useState(
    () => searchParams.get("semester") ?? "ALL"
  );
  const [resourceType, setResourceType] = useState(
    () => searchParams.get("resourceType") ?? "ALL"
  );
  const [answerType, setAnswerType] = useState(
    () => searchParams.get("answerType") ?? "ALL"
  );
  const [sort, setSort] = useState(() => searchParams.get("sort") ?? "latest");
  const [page, setPage] = useState(() => Number(searchParams.get("page")) || 1);
  const [showFilters, setShowFilters] = useState(true);

  const [items, setItems] = useState<ResourceListItem[]>(initialResources);
  const [total, setTotal] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [loading, setLoading] = useState(false);

  const isFirstRender = useRef(true);

  const activeSchool = useMemo(
    () => schools.find((s) => s.code === schoolCode) ?? schools[0],
    [schools, schoolCode]
  );

  const availableColleges = useMemo(
    () => activeSchool?.colleges ?? [],
    [activeSchool]
  );

  const availableMajors = useMemo(() => {
    if (!activeSchool) return [];
    return activeSchool.majors.filter((m) => {
      if (campusId !== "ALL" && m.campusId && m.campusId !== campusId) {
        return false;
      }
      if (collegeId !== "ALL" && m.collegeId !== collegeId) {
        return false;
      }
      return true;
    });
  }, [activeSchool, campusId, collegeId]);

  const availableCourses = useMemo(() => {
    if (!activeSchool) return [];
    const kw = query.trim().toLowerCase();
    return activeSchool.courses.filter((c) => {
      if (scope === "PUBLIC" && !c.isPublicBase) return false;
      if (scope === "MAJOR" && c.isPublicBase) return false;
      if (campusId !== "ALL" && c.campusId && c.campusId !== campusId) {
        return false;
      }
      if (majorId !== "ALL" && !c.majorIds.includes(majorId)) {
        return false;
      }
      if (kw) {
        const hitName = c.name.toLowerCase().includes(kw);
        const hitCode = c.code.toLowerCase().includes(kw);
        const hitAlias = c.aliases.some((a) => a.toLowerCase().includes(kw));
        if (!hitName && !hitCode && !hitAlias) return false;
      }
      return true;
    });
  }, [activeSchool, campusId, majorId, query, scope]);

  const syncUrl = (overrides: Record<string, string | number> = {}) => {
    const state = {
      view: viewMode,
      q: query.trim(),
      school: schoolCode,
      campus: campusId,
      college: collegeId,
      major: majorId,
      course: courseId,
      scope,
      academicYear,
      semester,
      resourceType,
      answerType,
      sort,
      page,
      ...overrides,
    };

    const params = new URLSearchParams();
    if (state.view === "courses") params.set("view", "courses");
    if (String(state.q)) params.set("q", String(state.q));
    if (state.school && state.school !== defaultSchoolCode) {
      params.set("school", String(state.school));
    }
    if (state.campus !== "ALL") params.set("campus", String(state.campus));
    if (state.college !== "ALL") params.set("college", String(state.college));
    if (state.major !== "ALL") params.set("major", String(state.major));
    if (state.course !== "ALL") params.set("course", String(state.course));
    if (state.scope !== "ALL") params.set("scope", String(state.scope));
    if (state.academicYear !== "ALL") {
      params.set("academicYear", String(state.academicYear));
    }
    if (state.semester !== "ALL") params.set("semester", String(state.semester));
    if (state.resourceType !== "ALL") {
      params.set("resourceType", String(state.resourceType));
    }
    if (state.answerType !== "ALL") {
      params.set("answerType", String(state.answerType));
    }
    if (state.sort !== "latest") params.set("sort", String(state.sort));
    if (Number(state.page) > 1) params.set("page", String(state.page));

    const qs = params.toString();
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
    }
  };

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (schoolCode) params.set("school", schoolCode);
        if (campusId !== "ALL") params.set("campus", campusId);
        if (collegeId !== "ALL") params.set("college", collegeId);
        if (majorId !== "ALL") params.set("major", majorId);
        if (courseId !== "ALL") params.set("course", courseId);
        if (scope !== "ALL") params.set("scope", scope);
        if (academicYear !== "ALL") params.set("academicYear", academicYear);
        if (semester !== "ALL") params.set("semester", semester);
        if (resourceType !== "ALL") params.set("resourceType", resourceType);
        if (answerType !== "ALL") params.set("answerType", answerType);
        if (sort) params.set("sort", sort);
        params.set("page", String(page));

        const res = await fetch(`/api/resources?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as {
            items: ResourceListItem[];
            total: number;
            totalPages: number;
          };
          setItems(data.items);
          setTotal(data.total);
          setTotalPages(data.totalPages);
        }
      } catch (err) {
        if ((err as { name?: string }).name !== "AbortError") {
          console.error(err);
        }
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    query,
    schoolCode,
    campusId,
    collegeId,
    majorId,
    courseId,
    scope,
    academicYear,
    semester,
    resourceType,
    answerType,
    sort,
    page,
  ]);

  const hasActiveFilters =
    query.trim() !== "" ||
    campusId !== "ALL" ||
    collegeId !== "ALL" ||
    majorId !== "ALL" ||
    courseId !== "ALL" ||
    scope !== "ALL" ||
    academicYear !== "ALL" ||
    semester !== "ALL" ||
    resourceType !== "ALL" ||
    answerType !== "ALL";

  const handleReset = () => {
    setQuery("");
    setCampusId("ALL");
    setCollegeId("ALL");
    setMajorId("ALL");
    setCourseId("ALL");
    setScope("ALL");
    setAcademicYear("ALL");
    setSemester("ALL");
    setResourceType("ALL");
    setAnswerType("ALL");
    setSort("latest");
    setPage(1);
    syncUrl({
      q: "",
      campus: "ALL",
      college: "ALL",
      major: "ALL",
      course: "ALL",
      scope: "ALL",
      academicYear: "ALL",
      semester: "ALL",
      resourceType: "ALL",
      answerType: "ALL",
      sort: "latest",
      page: 1,
    });
  };

  if (!activeSchool) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>暂无学校与课程数据</CardTitle>
          <CardDescription>
            请在后台配置或执行数据库种子脚本初始化学校与课程目录。
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* 搜索框 + 视图切换 + 级联多维筛选 */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                const v = e.target.value;
                setQuery(v);
                setPage(1);
                syncUrl({ q: v, page: 1 });
              }}
              placeholder="搜索资料标题、课程名或简称（如：高数、大物、数构、计网）"
              aria-label="搜索学习资料或课程"
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] pl-9 pr-9 text-sm outline-none transition-colors focus:border-[var(--primary)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setPage(1);
                  syncUrl({ q: "", page: 1 });
                }}
                aria-label="清空搜索"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowFilters((v) => !v)}
            className="h-10 shrink-0 gap-1.5 rounded-xl px-3"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden sm:inline">筛选</span>
          </Button>
        </div>

        {/* 热搜 + 视图切换 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {hotSearches.length > 0 && (
              <>
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted-foreground)]">
                  <Flame className="h-3 w-3 text-orange-500" />
                  热搜:
                </span>
                {hotSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      const next = query === term ? "" : term;
                      setQuery(next);
                      setPage(1);
                      syncUrl({ q: next, page: 1 });
                    }}
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                      query === term
                        ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                        : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                    )}
                  >
                    {term}
                  </button>
                ))}
              </>
            )}
          </div>

          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--background)] p-0.5">
            <button
              type="button"
              onClick={() => {
                setViewMode("resources");
                syncUrl({ view: "resources" });
              }}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                viewMode === "resources"
                  ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              )}
            >
              <List className="h-3.5 w-3.5" />
              资料列表
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode("courses");
                syncUrl({ view: "courses" });
              }}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                viewMode === "courses"
                  ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              按课程浏览
            </button>
          </div>
        </div>

        {/* 级联多维筛选区（不含任课老师） */}
        {showFilters && (
          <div className="space-y-3 border-t border-[var(--border)] pt-3">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[var(--muted-foreground)]">学校</span>
                <select
                  value={activeSchool.code}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    setSchoolCode(nextCode);
                    setCampusId("ALL");
                    setCollegeId("ALL");
                    setMajorId("ALL");
                    setCourseId("ALL");
                    setPage(1);
                    syncUrl({
                      school: nextCode,
                      campus: "ALL",
                      college: "ALL",
                      major: "ALL",
                      course: "ALL",
                      page: 1,
                    });
                  }}
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs outline-none focus:border-[var(--primary)]"
                >
                  {schools.map((s) => (
                    <option key={s.id} value={s.code}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[var(--muted-foreground)]">校区</span>
                <select
                  value={campusId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setCampusId(v);
                    setMajorId("ALL");
                    setCourseId("ALL");
                    setPage(1);
                    syncUrl({ campus: v, major: "ALL", course: "ALL", page: 1 });
                  }}
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs outline-none focus:border-[var(--primary)]"
                >
                  <option value="ALL">全部校区</option>
                  {activeSchool.campuses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[var(--muted-foreground)]">学院</span>
                <select
                  value={collegeId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setCollegeId(v);
                    setMajorId("ALL");
                    setCourseId("ALL");
                    setPage(1);
                    syncUrl({ college: v, major: "ALL", course: "ALL", page: 1 });
                  }}
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs outline-none focus:border-[var(--primary)]"
                >
                  <option value="ALL">全部学院</option>
                  {availableColleges.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[var(--muted-foreground)]">专业</span>
                <select
                  value={majorId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setMajorId(v);
                    setCourseId("ALL");
                    setPage(1);
                    syncUrl({ major: v, course: "ALL", page: 1 });
                  }}
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs outline-none focus:border-[var(--primary)]"
                >
                  <option value="ALL">全部专业</option>
                  {availableMajors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="col-span-2 sm:col-span-1 flex flex-col gap-1 text-xs">
                <span className="text-[var(--muted-foreground)]">课程</span>
                <select
                  value={courseId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setCourseId(v);
                    setPage(1);
                    syncUrl({ course: v, page: 1 });
                  }}
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs outline-none focus:border-[var(--primary)]"
                >
                  <option value="ALL">全部课程</option>
                  {availableCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {viewMode === "resources" && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-[var(--muted-foreground)]">学年</span>
                  <select
                    value={academicYear}
                    onChange={(e) => {
                      const v = e.target.value;
                      setAcademicYear(v);
                      setPage(1);
                      syncUrl({ academicYear: v, page: 1 });
                    }}
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs outline-none focus:border-[var(--primary)]"
                  >
                    <option value="ALL">全部学年</option>
                    {academicYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-[var(--muted-foreground)]">学期</span>
                  <select
                    value={semester}
                    onChange={(e) => {
                      const v = e.target.value;
                      setSemester(v);
                      setPage(1);
                      syncUrl({ semester: v, page: 1 });
                    }}
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs outline-none focus:border-[var(--primary)]"
                  >
                    <option value="ALL">全部学期</option>
                    {SEMESTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-[var(--muted-foreground)]">资料类型</span>
                  <select
                    value={resourceType}
                    onChange={(e) => {
                      const v = e.target.value;
                      setResourceType(v);
                      setPage(1);
                      syncUrl({ resourceType: v, page: 1 });
                    }}
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs outline-none focus:border-[var(--primary)]"
                  >
                    <option value="ALL">全部类型</option>
                    {RESOURCE_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-[var(--muted-foreground)]">答案情况</span>
                  <select
                    value={answerType}
                    onChange={(e) => {
                      const v = e.target.value;
                      setAnswerType(v);
                      setPage(1);
                      syncUrl({ answerType: v, page: 1 });
                    }}
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs outline-none focus:border-[var(--primary)]"
                  >
                    <option value="ALL">不限答案</option>
                    {ANSWER_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { value: "ALL", label: "全部课程" },
                    { value: "PUBLIC", label: "公共基础课" },
                    { value: "MAJOR", label: "专业核心课" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setScope(opt.value);
                      setCourseId("ALL");
                      setPage(1);
                      syncUrl({ scope: opt.value, course: "ALL", page: 1 });
                    }}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      scope === opt.value
                        ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                        : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {viewMode === "resources" && (
                  <div className="flex items-center gap-1.5">
                    <Filter className="h-3.5 w-3.5 text-[var(--muted-foreground)]" />
                    <select
                      value={sort}
                      aria-label="排序方式"
                      onChange={(e) => {
                        const v = e.target.value;
                        setSort(v);
                        setPage(1);
                        syncUrl({ sort: v, page: 1 });
                      }}
                      className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs outline-none focus:border-[var(--primary)]"
                    >
                      <option value="latest">最新发布</option>
                      <option value="popular">最多下载</option>
                      <option value="views">最多浏览</option>
                    </select>
                  </div>
                )}

                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                    className="h-8 gap-1 px-2 text-xs text-[var(--muted-foreground)]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    重置
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 结果统计栏 */}
      <div className="flex items-center justify-between px-1 text-xs text-[var(--muted-foreground)]">
        <span className="flex items-center gap-1.5">
          {viewMode === "resources" ? (
            <>
              <FileText className="h-3.5 w-3.5" />
              {loading ? (
                "正在检索..."
              ) : (
                <>
                  共找到 <strong className="text-[var(--foreground)]">{total}</strong> 份资料
                </>
              )}
            </>
          ) : (
            <>
              <BookOpen className="h-3.5 w-3.5" />
              共 <strong className="text-[var(--foreground)]">{availableCourses.length}</strong> 门课程
            </>
          )}
        </span>
        <span>{activeSchool.name}</span>
      </div>

      {/* 主体内容区：资料列表 OR 按课程浏览 */}
      {viewMode === "resources" ? (
        items.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">暂无符合条件的公开资料</CardTitle>
              <CardDescription>
                可尝试更换课程简称关键词，或重置筛选条件后查看全部资料。
              </CardDescription>
            </CardHeader>
            {hasActiveFilters && (
              <CardContent>
                <Button type="button" variant="outline" size="sm" onClick={handleReset}>
                  清空筛选条件
                </Button>
              </CardContent>
            )}
          </Card>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              {items.map((item) => (
                <Link
                  key={item.id}
                  href={`/resources/${item.id}`}
                  className="group block"
                >
                  <Card className="h-full transition-colors group-hover:border-[var(--primary)]/60">
                    <CardHeader className="pb-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge>{RESOURCE_TYPE_LABELS[item.resourceType]}</Badge>
                        <Badge variant="secondary">
                          {item.course.name}
                        </Badge>
                        <Badge variant="outline" className="text-[11px]">
                          {ANSWER_TYPE_LABELS[item.answerType]}
                        </Badge>
                      </div>
                      <CardTitle className="pt-1 text-sm leading-snug group-hover:text-[var(--primary)]">
                        {item.title}
                      </CardTitle>
                      {(item.aiSummary || item.description) && (
                        <CardDescription className="line-clamp-2 pt-0.5">
                          {item.aiSummary || item.description}
                        </CardDescription>
                      )}
                    </CardHeader>
                    <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-0 text-[11px] text-[var(--muted-foreground)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {item.academicYear} · {SEMESTER_LABELS[item.semester]}
                        </span>
                        <span>·</span>
                        <span>{PAPER_TYPE_LABELS[item.paperType]}</span>
                        {item.examMode !== "NOT_APPLICABLE" && (
                          <>
                            <span>·</span>
                            <span>{EXAM_MODE_LABELS[item.examMode]}</span>
                          </>
                        )}
                      </div>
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

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => {
                    const p = Math.max(1, page - 1);
                    setPage(p);
                    syncUrl({ page: p });
                  }}
                >
                  上一页
                </Button>
                <span className="text-xs text-[var(--muted-foreground)]">
                  第 {page} / {totalPages} 页
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => {
                    const p = Math.min(totalPages, page + 1);
                    setPage(p);
                    syncUrl({ page: p });
                  }}
                >
                  下一页
                </Button>
              </div>
            )}
          </div>
        )
      ) : availableCourses.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">没有匹配的课程</CardTitle>
            <CardDescription>
              可以尝试更换简称关键词或重置筛选条件。
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {availableCourses.map((course) => (
            <Link
              key={course.id}
              href={`/courses/${course.id}`}
              className="group block"
            >
              <Card className="flex h-full flex-col justify-between transition-colors group-hover:border-[var(--primary)]/60">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-sm group-hover:text-[var(--primary)]">
                      {course.name}
                    </CardTitle>
                    <Badge variant="secondary" className="shrink-0">
                      {course.code}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <Badge variant={course.isPublicBase ? "default" : "outline"} className="text-[11px]">
                      {course.isPublicBase ? "公共基础课" : "专业核心课"}
                    </Badge>
                    {course.credits !== null && (
                      <span className="text-[11px] text-[var(--muted-foreground)]">
                        {course.credits} 学分
                      </span>
                    )}
                  </div>
                  {course.description && (
                    <CardDescription className="line-clamp-2 pt-1">
                      {course.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="flex items-center justify-between gap-2 pt-0">
                  <div className="flex flex-wrap gap-1">
                    {course.aliases.slice(0, 3).map((alias) => (
                      <Badge key={alias} variant="outline" className="text-[11px]">
                        {alias}
                      </Badge>
                    ))}
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--primary)]">
                    <Sparkles className="h-3 w-3" />
                    {course.resourceCount} 份
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
