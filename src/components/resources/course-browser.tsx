"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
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
import { cn } from "@/lib/utils";

export interface BrowserCampus {
  id: string;
  code: string;
  name: string;
  isDefault: boolean;
}

export interface BrowserCollege {
  id: string;
  code: string;
  name: string;
  isPublicBase: boolean;
}

export interface BrowserMajor {
  id: string;
  code: string;
  name: string;
  collegeId: string;
  campusId: string | null;
}

export interface BrowserCourse {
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
  resourceTypes: string[];
}

export interface BrowserSchool {
  id: string;
  code: string;
  name: string;
  shortName: string;
  campuses: BrowserCampus[];
  colleges: BrowserCollege[];
  majors: BrowserMajor[];
  courses: BrowserCourse[];
}

const RESOURCE_TYPE_OPTIONS = [
  { value: "ALL", label: "全部类型" },
  { value: "FINAL_EXAM", label: "期末真题" },
  { value: "FINAL_RECALL", label: "期末回忆卷" },
  { value: "MIDTERM_EXAM", label: "期中试题" },
  { value: "MOCK_EXAM", label: "模拟练习卷" },
  { value: "REVIEW_NOTES", label: "复习笔记" },
  { value: "LAB_REPORT", label: "实验课设" },
  { value: "SLIDES", label: "课件 PPT" },
] as const;

const SCOPE_OPTIONS = [
  { value: "ALL", label: "全部课程" },
  { value: "PUBLIC", label: "公共基础课" },
  { value: "MAJOR", label: "专业核心课" },
] as const;

export function CourseBrowser({ schools }: { schools: BrowserSchool[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const defaultSchoolCode = schools[0]?.code ?? "";

  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [schoolCode, setSchoolCode] = useState(
    () => searchParams.get("school") ?? defaultSchoolCode
  );
  const [campusId, setCampusId] = useState(
    () => searchParams.get("campus") ?? "ALL"
  );
  const [majorId, setMajorId] = useState(
    () => searchParams.get("major") ?? "ALL"
  );
  const [scope, setScope] = useState<"ALL" | "PUBLIC" | "MAJOR">(() => {
    const val = searchParams.get("scope");
    return val === "PUBLIC" || val === "MAJOR" ? val : "ALL";
  });
  const [resourceType, setResourceType] = useState(
    () => searchParams.get("type") ?? "ALL"
  );
  const [showFilters, setShowFilters] = useState(true);

  const syncUrl = (next: {
    q?: string;
    school?: string;
    campus?: string;
    major?: string;
    scope?: string;
    type?: string;
  }) => {
    const params = new URLSearchParams();
    const qVal = next.q ?? query;
    const schoolVal = next.school ?? schoolCode;
    const campusVal = next.campus ?? campusId;
    const majorVal = next.major ?? majorId;
    const scopeVal = next.scope ?? scope;
    const typeVal = next.type ?? resourceType;

    if (qVal.trim()) params.set("q", qVal.trim());
    if (schoolVal && schoolVal !== defaultSchoolCode) {
      params.set("school", schoolVal);
    }
    if (campusVal !== "ALL") params.set("campus", campusVal);
    if (majorVal !== "ALL") params.set("major", majorVal);
    if (scopeVal !== "ALL") params.set("scope", scopeVal);
    if (typeVal !== "ALL") params.set("type", typeVal);

    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const activeSchool = useMemo(
    () => schools.find((s) => s.code === schoolCode) ?? schools[0],
    [schools, schoolCode]
  );

  const campusNameMap = useMemo(() => {
    const map = new Map<string, string>();
    activeSchool?.campuses.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [activeSchool]);

  const majorNameMap = useMemo(() => {
    const map = new Map<string, string>();
    activeSchool?.majors.forEach((m) => map.set(m.id, m.name));
    return map;
  }, [activeSchool]);

  const availableMajors = useMemo(() => {
    if (!activeSchool) return [];
    if (campusId === "ALL") return activeSchool.majors;
    return activeSchool.majors.filter(
      (m) => !m.campusId || m.campusId === campusId
    );
  }, [activeSchool, campusId]);

  const filteredCourses = useMemo(() => {
    if (!activeSchool) return [];
    const kw = query.trim().toLowerCase();

    return activeSchool.courses.filter((course) => {
      if (scope === "PUBLIC" && !course.isPublicBase) return false;
      if (scope === "MAJOR" && course.isPublicBase) return false;

      if (campusId !== "ALL") {
        // 公共基础课通常跨校区通用（campusId 为 null）
        if (course.campusId && course.campusId !== campusId) return false;
      }

      if (majorId !== "ALL") {
        if (!course.majorIds.includes(majorId)) return false;
      }

      if (resourceType !== "ALL") {
        if (!course.resourceTypes.includes(resourceType)) return false;
      }

      if (kw) {
        const hitName = course.name.toLowerCase().includes(kw);
        const hitCode = course.code.toLowerCase().includes(kw);
        const hitDesc = (course.description ?? "").toLowerCase().includes(kw);
        const hitAlias = course.aliases.some((a) =>
          a.toLowerCase().includes(kw)
        );
        if (!hitName && !hitCode && !hitDesc && !hitAlias) return false;
      }

      return true;
    });
  }, [activeSchool, campusId, majorId, query, resourceType, scope]);

  const hasActiveFilters =
    query.trim() !== "" ||
    campusId !== "ALL" ||
    majorId !== "ALL" ||
    scope !== "ALL" ||
    resourceType !== "ALL";

  const handleReset = () => {
    setQuery("");
    setCampusId("ALL");
    setMajorId("ALL");
    setScope("ALL");
    setResourceType("ALL");
    syncUrl({
      q: "",
      campus: "ALL",
      major: "ALL",
      scope: "ALL",
      type: "ALL",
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
      {/* 顶部搜索栏 */}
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
                syncUrl({ q: v });
              }}
              placeholder="搜索课程名、代码或简称（如：高数、大物、数构、计网）"
              aria-label="搜索课程或资料"
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] pl-9 pr-9 text-sm outline-none transition-colors focus:border-[var(--primary)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  syncUrl({ q: "" });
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

        {/* 多维筛选面板（动态读取学校/校区/专业/类型，不含任课老师） */}
        {showFilters && (
          <div className="space-y-3 border-t border-[var(--border)] pt-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {/* 学校选择 */}
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[var(--muted-foreground)]">学校</span>
                <select
                  value={activeSchool.code}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    setSchoolCode(nextCode);
                    setCampusId("ALL");
                    setMajorId("ALL");
                    syncUrl({ school: nextCode, campus: "ALL", major: "ALL" });
                  }}
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-sm outline-none focus:border-[var(--primary)]"
                >
                  {schools.map((s) => (
                    <option key={s.id} value={s.code}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              {/* 校区筛选 */}
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[var(--muted-foreground)]">校区</span>
                <select
                  value={campusId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setCampusId(v);
                    setMajorId("ALL");
                    syncUrl({ campus: v, major: "ALL" });
                  }}
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-sm outline-none focus:border-[var(--primary)]"
                >
                  <option value="ALL">全部校区</option>
                  {activeSchool.campuses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              {/* 专业筛选 */}
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[var(--muted-foreground)]">专业</span>
                <select
                  value={majorId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setMajorId(v);
                    syncUrl({ major: v });
                  }}
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-sm outline-none focus:border-[var(--primary)]"
                >
                  <option value="ALL">全部专业</option>
                  {availableMajors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* 课程范围 + 资料类型 */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {SCOPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setScope(opt.value);
                      syncUrl({ scope: opt.value });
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
                <Filter className="h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)]" />
                <select
                  value={resourceType}
                  aria-label="按资料类型筛选"
                  onChange={(e) => {
                    const v = e.target.value;
                    setResourceType(v);
                    syncUrl({ type: v });
                  }}
                  className="h-8 flex-1 sm:flex-none rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs outline-none focus:border-[var(--primary)]"
                >
                  {RESOURCE_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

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

      {/* 结果统计条 */}
      <div className="flex items-center justify-between px-1 text-xs text-[var(--muted-foreground)]">
        <span className="flex items-center gap-1.5">
          <BookOpen className="h-3.5 w-3.5" />
          共找到 <strong className="text-[var(--foreground)]">{filteredCourses.length}</strong> 门课程
        </span>
        <span>{activeSchool.name}</span>
      </div>

      {/* 课程卡片列表 */}
      {filteredCourses.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">没有匹配的课程或资料</CardTitle>
            <CardDescription>
              可以尝试更换课程简称关键词，或重置筛选条件后查看全部课程。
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
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCourses.map((course) => {
            const campusLabel = course.campusId
              ? campusNameMap.get(course.campusId)
              : "全校通用";
            const firstMajorName = course.majorIds
              .map((id) => majorNameMap.get(id))
              .find(Boolean);

            return (
              <Card
                key={course.id}
                className="flex flex-col justify-between transition-colors hover:border-[var(--primary)]/50"
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="leading-snug">{course.name}</CardTitle>
                    <Badge variant="secondary" className="shrink-0">
                      {course.code}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <Badge variant={course.isPublicBase ? "default" : "outline"} className="text-[11px]">
                      {course.isPublicBase ? "公共基础课" : firstMajorName ?? "专业课"}
                    </Badge>
                    {campusLabel && (
                      <span className="text-[11px] text-[var(--muted-foreground)]">
                        {campusLabel}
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
                  <span className="shrink-0 text-xs text-[var(--muted-foreground)]">
                    {course.resourceCount} 份资料
                  </span>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
