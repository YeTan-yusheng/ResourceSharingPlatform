"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  GraduationCap,
  Loader2,
  Plus,
  School as SchoolIcon,
  Trash2,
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

interface OrgCampus {
  id: string;
  schoolId: string;
  code: string;
  name: string;
  isDefault: boolean;
  sortOrder: number;
}

interface OrgCollege {
  id: string;
  schoolId: string;
  code: string;
  name: string;
  isPublicBase: boolean;
  sortOrder: number;
}

interface OrgMajor {
  id: string;
  schoolId: string;
  collegeId: string;
  campusId: string | null;
  code: string;
  name: string;
  sortOrder: number;
}

interface OrgCourse {
  id: string;
  schoolId: string;
  campusId: string | null;
  code: string;
  name: string;
  aliases: string[];
  isPublicBase: boolean;
  credits: number | null;
  description: string | null;
  isApproved: boolean;
  majorIds: string[];
  resourceCount: number;
}

interface OrgSchool {
  id: string;
  code: string;
  name: string;
  shortName: string;
  emailDomain: string | null;
  isActive: boolean;
  sortOrder: number;
  resourceCount: number;
  userCount: number;
  campuses: OrgCampus[];
  colleges: OrgCollege[];
  majors: OrgMajor[];
  courses: OrgCourse[];
}

export function AdminOrgManager() {
  const [schools, setSchools] = useState<OrgSchool[]>([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>("");
  const [subTab, setSubTab] = useState<
    "campuses" | "colleges" | "majors" | "courses"
  >("courses");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // 新增学校表单
  const [showNewSchool, setShowNewSchool] = useState(false);
  const [schoolCode, setSchoolCode] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [schoolShort, setSchoolShort] = useState("");
  const [schoolDomain, setSchoolDomain] = useState("");

  // 新增校区
  const [campusCode, setCampusCode] = useState("");
  const [campusName, setCampusName] = useState("");
  const [campusDefault, setCampusDefault] = useState(false);

  // 新增学院
  const [collegeCode, setCollegeCode] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [collegePublic, setCollegePublic] = useState(false);

  // 新增专业
  const [majorCode, setMajorCode] = useState("");
  const [majorName, setMajorName] = useState("");
  const [majorCollegeId, setMajorCollegeId] = useState("");
  const [majorCampusId, setMajorCampusId] = useState("");

  // 新增课程
  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [courseAliases, setCourseAliases] = useState("");
  const [courseCampusId, setCourseCampusId] = useState("");
  const [coursePublic, setCoursePublic] = useState(false);
  const [courseMajorIds, setCourseMajorIds] = useState<string[]>([]);

  const loadOrg = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/org", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        schools?: OrgSchool[];
        error?: string;
      };
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "加载组织架构失败" });
        return;
      }
      const list = data.schools ?? [];
      setSchools(list);
      setSelectedSchoolId((prev) =>
        list.some((s) => s.id === prev) ? prev : list[0]?.id ?? ""
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrg();
  }, [loadOrg]);

  const activeSchool = useMemo(
    () => schools.find((s) => s.id === selectedSchoolId) ?? schools[0] ?? null,
    [schools, selectedSchoolId]
  );

  const runMutation = async (
    url: string,
    method: "POST" | "PATCH" | "DELETE",
    body?: object,
    successText?: string
  ) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "操作失败" });
        return false;
      }
      if (successText) setBanner({ type: "ok", text: successText });
      await loadOrg();
      return true;
    } finally {
      setBusy(false);
    }
  };

  if (loading && schools.length === 0) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--muted-foreground)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          正在加载多校组织与课程架构...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <SchoolIcon className="h-4 w-4 text-[var(--primary)]" />
                多校组织与课程管理
              </CardTitle>
              <CardDescription>
                支持跨高校拓展：管理学校、校区、学院、专业及课程（含课程简称别名，严禁含任课老师字段）。
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => setShowNewSchool((v) => !v)}
              className="gap-1 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              新增学校
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 text-xs">
          {banner && (
            <div
              className={
                banner.type === "ok"
                  ? "rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
              }
            >
              {banner.text}
            </div>
          )}

          {showNewSchool && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runMutation(
                  "/api/admin/org/schools",
                  "POST",
                  {
                    code: schoolCode,
                    name: schoolName,
                    shortName: schoolShort,
                    emailDomain: schoolDomain || null,
                  },
                  `已新增学校「${schoolName}」`
                );
                if (ok) {
                  setSchoolCode("");
                  setSchoolName("");
                  setSchoolShort("");
                  setSchoolDomain("");
                  setShowNewSchool(false);
                }
              }}
              className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border)] bg-[var(--muted)]/40 p-3 sm:grid-cols-4"
            >
              <input
                required
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value)}
                placeholder="代码 (如 sdu)"
                className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
              />
              <input
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="学校全称 (如 山东大学)"
                className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
              />
              <input
                required
                value={schoolShort}
                onChange={(e) => setSchoolShort(e.target.value)}
                placeholder="简称 (如 山大)"
                className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
              />
              <div className="flex gap-1.5">
                <input
                  value={schoolDomain}
                  onChange={(e) => setSchoolDomain(e.target.value)}
                  placeholder="邮箱域名 (选填)"
                  className="h-8 flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
                />
                <Button type="submit" size="sm" disabled={busy} className="h-8">
                  创建
                </Button>
              </div>
            </form>
          )}

          {schools.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[var(--muted-foreground)]">当前学校：</span>
              <select
                value={activeSchool?.id ?? ""}
                onChange={(e) => setSelectedSchoolId(e.target.value)}
                className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs font-medium"
              >
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code}){s.isActive ? "" : " [已停用]"}
                  </option>
                ))}
              </select>

              {activeSchool && (
                <>
                  <Badge variant="outline">
                    {activeSchool.courses.length} 门课程 ·{" "}
                    {activeSchool.resourceCount} 份资料 ·{" "}
                    {activeSchool.userCount} 名用户
                  </Badge>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      runMutation(
                        `/api/admin/org/schools/${activeSchool.id}`,
                        "PATCH",
                        { isActive: !activeSchool.isActive },
                        activeSchool.isActive
                          ? `已停用「${activeSchool.name}」`
                          : `已启用「${activeSchool.name}」`
                      )
                    }
                    className="h-8 text-xs"
                  >
                    {activeSchool.isActive ? "停用学校" : "启用学校"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      runMutation(
                        `/api/admin/org/schools/${activeSchool.id}`,
                        "DELETE",
                        undefined,
                        `已删除学校「${activeSchool.name}」`
                      )
                    }
                    className="h-8 gap-1 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    删除
                  </Button>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {activeSchool && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap gap-1.5 rounded-xl bg-[var(--muted)] p-1">
              {(
                [
                  ["courses", `课程 (${activeSchool.courses.length})`],
                  ["campuses", `校区 (${activeSchool.campuses.length})`],
                  ["colleges", `学院 (${activeSchool.colleges.length})`],
                  ["majors", `专业 (${activeSchool.majors.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSubTab(key)}
                  className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    subTab === key
                      ? "bg-[var(--card)] text-[var(--foreground)] shadow-xs"
                      : "text-[var(--muted-foreground)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="space-y-4 text-xs">
            {/* 校区管理 */}
            {subTab === "campuses" && (
              <div className="space-y-3">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await runMutation(
                      "/api/admin/org/campuses",
                      "POST",
                      {
                        schoolId: activeSchool.id,
                        code: campusCode,
                        name: campusName,
                        isDefault: campusDefault,
                      },
                      `已新增校区「${campusName}」`
                    );
                    if (ok) {
                      setCampusCode("");
                      setCampusName("");
                      setCampusDefault(false);
                    }
                  }}
                  className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--muted)]/40 p-3"
                >
                  <input
                    required
                    value={campusCode}
                    onChange={(e) => setCampusCode(e.target.value)}
                    placeholder="校区代码 (如 main)"
                    className="h-8 w-36 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5"
                  />
                  <input
                    required
                    value={campusName}
                    onChange={(e) => setCampusName(e.target.value)}
                    placeholder="校区名称 (如 中心校区)"
                    className="h-8 flex-1 min-w-40 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5"
                  />
                  <label className="inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={campusDefault}
                      onChange={(e) => setCampusDefault(e.target.checked)}
                    />
                    设为默认
                  </label>
                  <Button type="submit" size="sm" disabled={busy} className="h-8">
                    添加校区
                  </Button>
                </form>

                <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
                  {activeSchool.campuses.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5 text-[var(--muted-foreground)]" />
                        <span className="font-medium">{c.name}</span>
                        <Badge variant="outline">{c.code}</Badge>
                        {c.isDefault && <Badge>默认</Badge>}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() =>
                          runMutation(
                            `/api/admin/org/campuses/${c.id}`,
                            "DELETE",
                            undefined,
                            `已删除校区「${c.name}」`
                          )
                        }
                        className="h-7 px-2 text-red-600"
                      >
                        删除
                      </Button>
                    </div>
                  ))}
                  {activeSchool.campuses.length === 0 && (
                    <p className="p-4 text-center text-[var(--muted-foreground)]">
                      暂无校区记录
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* 学院管理 */}
            {subTab === "colleges" && (
              <div className="space-y-3">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await runMutation(
                      "/api/admin/org/colleges",
                      "POST",
                      {
                        schoolId: activeSchool.id,
                        code: collegeCode,
                        name: collegeName,
                        isPublicBase: collegePublic,
                      },
                      `已新增学院「${collegeName}」`
                    );
                    if (ok) {
                      setCollegeCode("");
                      setCollegeName("");
                      setCollegePublic(false);
                    }
                  }}
                  className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--muted)]/40 p-3"
                >
                  <input
                    required
                    value={collegeCode}
                    onChange={(e) => setCollegeCode(e.target.value)}
                    placeholder="学院代码 (如 cs)"
                    className="h-8 w-36 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5"
                  />
                  <input
                    required
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    placeholder="学院名称 (如 计算机学院)"
                    className="h-8 flex-1 min-w-44 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5"
                  />
                  <label className="inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={collegePublic}
                      onChange={(e) => setCollegePublic(e.target.checked)}
                    />
                    公共基础部
                  </label>
                  <Button type="submit" size="sm" disabled={busy} className="h-8">
                    添加学院
                  </Button>
                </form>

                <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
                  {activeSchool.colleges.map((col) => (
                    <div
                      key={col.id}
                      className="flex items-center justify-between gap-2 p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{col.name}</span>
                        <Badge variant="outline">{col.code}</Badge>
                        {col.isPublicBase && <Badge>公共基础部</Badge>}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() =>
                          runMutation(
                            `/api/admin/org/colleges/${col.id}`,
                            "DELETE",
                            undefined,
                            `已删除学院「${col.name}」`
                          )
                        }
                        className="h-7 px-2 text-red-600"
                      >
                        删除
                      </Button>
                    </div>
                  ))}
                  {activeSchool.colleges.length === 0 && (
                    <p className="p-4 text-center text-[var(--muted-foreground)]">
                      暂无学院记录
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* 专业管理 */}
            {subTab === "majors" && (
              <div className="space-y-3">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await runMutation(
                      "/api/admin/org/majors",
                      "POST",
                      {
                        schoolId: activeSchool.id,
                        collegeId:
                          majorCollegeId || activeSchool.colleges[0]?.id || "",
                        campusId: majorCampusId || null,
                        code: majorCode,
                        name: majorName,
                      },
                      `已新增专业「${majorName}」`
                    );
                    if (ok) {
                      setMajorCode("");
                      setMajorName("");
                    }
                  }}
                  className="grid grid-cols-1 gap-2 rounded-xl bg-[var(--muted)]/40 p-3 sm:grid-cols-5"
                >
                  <select
                    value={majorCollegeId || activeSchool.colleges[0]?.id || ""}
                    onChange={(e) => setMajorCollegeId(e.target.value)}
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2"
                  >
                    {activeSchool.colleges.map((col) => (
                      <option key={col.id} value={col.id}>
                        {col.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={majorCampusId}
                    onChange={(e) => setMajorCampusId(e.target.value)}
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2"
                  >
                    <option value="">不限校区</option>
                    {activeSchool.campuses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    value={majorCode}
                    onChange={(e) => setMajorCode(e.target.value)}
                    placeholder="专业代码 (如 cs-ai)"
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5"
                  />
                  <input
                    required
                    value={majorName}
                    onChange={(e) => setMajorName(e.target.value)}
                    placeholder="专业名称"
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={busy || activeSchool.colleges.length === 0}
                    className="h-8"
                  >
                    添加专业
                  </Button>
                </form>

                <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
                  {activeSchool.majors.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <GraduationCap className="h-3.5 w-3.5 text-[var(--muted-foreground)]" />
                        <span className="font-medium">{m.name}</span>
                        <Badge variant="outline">{m.code}</Badge>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() =>
                          runMutation(
                            `/api/admin/org/majors/${m.id}`,
                            "DELETE",
                            undefined,
                            `已删除专业「${m.name}」`
                          )
                        }
                        className="h-7 px-2 text-red-600"
                      >
                        删除
                      </Button>
                    </div>
                  ))}
                  {activeSchool.majors.length === 0 && (
                    <p className="p-4 text-center text-[var(--muted-foreground)]">
                      暂无专业记录
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* 课程管理 */}
            {subTab === "courses" && (
              <div className="space-y-3">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await runMutation(
                      "/api/admin/org/courses",
                      "POST",
                      {
                        schoolId: activeSchool.id,
                        campusId: courseCampusId || null,
                        code: courseCode,
                        name: courseName,
                        aliases: courseAliases
                          .split(/[,，、\s]+/)
                          .map((s) => s.trim())
                          .filter(Boolean),
                        isPublicBase: coursePublic,
                        isApproved: true,
                        majorIds: courseMajorIds,
                      },
                      `已新增课程「${courseName}」`
                    );
                    if (ok) {
                      setCourseCode("");
                      setCourseName("");
                      setCourseAliases("");
                      setCourseMajorIds([]);
                    }
                  }}
                  className="space-y-2.5 rounded-xl bg-[var(--muted)]/40 p-3"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                    <input
                      required
                      value={courseCode}
                      onChange={(e) => setCourseCode(e.target.value)}
                      placeholder="课程代码 (如 CS101)"
                      className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5"
                    />
                    <input
                      required
                      value={courseName}
                      onChange={(e) => setCourseName(e.target.value)}
                      placeholder="课程名称 (如 编译原理)"
                      className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5"
                    />
                    <input
                      value={courseAliases}
                      onChange={(e) => setCourseAliases(e.target.value)}
                      placeholder="简称别名 (逗号分隔，如 编译)"
                      className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5"
                    />
                    <select
                      value={courseCampusId}
                      onChange={(e) => setCourseCampusId(e.target.value)}
                      className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2"
                    >
                      <option value="">全校通用</option>
                      {activeSchool.campuses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={coursePublic}
                          onChange={(e) => setCoursePublic(e.target.checked)}
                        />
                        全校公共基础课
                      </label>
                      {activeSchool.majors.map((m) => (
                        <label
                          key={m.id}
                          className="inline-flex items-center gap-1 text-[11px]"
                        >
                          <input
                            type="checkbox"
                            checked={courseMajorIds.includes(m.id)}
                            onChange={(e) => {
                              setCourseMajorIds((prev) =>
                                e.target.checked
                                  ? [...prev, m.id]
                                  : prev.filter((id) => id !== m.id)
                              );
                            }}
                          />
                          {m.name}
                        </label>
                      ))}
                    </div>
                    <Button type="submit" size="sm" disabled={busy} className="h-8">
                      添加课程
                    </Button>
                  </div>
                </form>

                <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
                  {activeSchool.courses.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-2 p-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium">{c.name}</span>
                          <Badge variant="outline">{c.code}</Badge>
                          {c.isPublicBase && <Badge>公共课</Badge>}
                          {!c.isApproved && (
                            <Badge variant="secondary">待审批</Badge>
                          )}
                          <span className="text-[11px] text-[var(--muted-foreground)]">
                            {c.resourceCount} 份资料
                          </span>
                        </div>
                        {c.aliases.length > 0 && (
                          <p className="text-[11px] text-[var(--muted-foreground)]">
                            简称：{c.aliases.join("、")}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {!c.isApproved && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              runMutation(
                                `/api/admin/org/courses/${c.id}`,
                                "PATCH",
                                { isApproved: true },
                                `已审批启用课程「${c.name}」`
                              )
                            }
                            className="h-7 px-2 text-emerald-600"
                          >
                            批准
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() =>
                            runMutation(
                              `/api/admin/org/courses/${c.id}`,
                              "DELETE",
                              undefined,
                              `已删除课程「${c.name}」`
                            )
                          }
                          className="h-7 px-2 text-red-600"
                        >
                          删除
                        </Button>
                      </div>
                    </div>
                  ))}
                  {activeSchool.courses.length === 0 && (
                    <p className="p-4 text-center text-[var(--muted-foreground)]">
                      暂无课程记录
                    </p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
