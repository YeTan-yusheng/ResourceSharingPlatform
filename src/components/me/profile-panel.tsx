"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookMarked,
  Download,
  FileCheck2,
  FileUp,
  Heart,
  Infinity as InfinityIcon,
  ListChecks,
  LogOut,
  Pencil,
  Save,
  Settings,
  ShieldCheck,
  User as UserIcon,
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
import type { AuthSchoolOption } from "@/components/auth/register-form";
import type { DailyQuota } from "@/lib/auth";

interface ProfileUser {
  id: string;
  email: string;
  nickname: string;
  studentId: string | null;
  role: "USER" | "ADMIN" | "SUPER_ADMIN";
  schoolId: string | null;
  campusId: string | null;
  majorId: string | null;
  contributionScore: number;
  school: { id: string; code: string; name: string } | null;
  campus: { id: string; code: string; name: string } | null;
  major: { id: string; code: string; name: string } | null;
}

const ROLE_LABEL: Record<ProfileUser["role"], string> = {
  USER: "普通用户",
  ADMIN: "普通管理员",
  SUPER_ADMIN: "超级管理员",
};

export function ProfilePanel({
  user,
  quota,
  schools,
}: {
  user: ProfileUser;
  quota: DailyQuota;
  schools: AuthSchoolOption[];
}) {
  const router = useRouter();

  const [editOpen, setEditOpen] = useState(false);
  const [nickname, setNickname] = useState(user.nickname);
  const [studentId, setStudentId] = useState(user.studentId ?? "");
  const [schoolId, setSchoolId] = useState(user.schoolId ?? "");
  const [campusId, setCampusId] = useState(user.campusId ?? "");
  const [majorId, setMajorId] = useState(user.majorId ?? "");
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const activeSchool = useMemo(
    () => schools.find((s) => s.id === schoolId),
    [schools, schoolId]
  );

  const availableMajors = useMemo(() => {
    if (!activeSchool) return [];
    if (!campusId) return activeSchool.majors;
    return activeSchool.majors.filter(
      (m) => !m.campusId || m.campusId === campusId
    );
  }, [activeSchool, campusId]);

  const openEditModal = () => {
    setNickname(user.nickname);
    setStudentId(user.studentId ?? "");
    setSchoolId(user.schoolId ?? "");
    setCampusId(user.campusId ?? "");
    setMajorId(user.majorId ?? "");
    setFeedback(null);
    setEditOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: nickname.trim(),
          studentId: studentId.trim() || null,
          schoolId: schoolId || null,
          campusId: campusId || null,
          majorId: majorId || null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "保存失败" });
        return;
      }

      setEditOpen(false);
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "网络请求异常" });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 账号信息卡：点击头像弹出编辑资料 */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={openEditModal}
                aria-label="点击头像编辑个人资料"
                title="点击头像编辑个人资料"
                className="group relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--primary)]/10 text-[var(--primary)] ring-2 ring-transparent transition hover:ring-[var(--primary)]/40 active:scale-95"
              >
                <UserIcon className="h-6 w-6" />
                <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--card)] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs">
                  <Pencil className="h-2.5 w-2.5" />
                </span>
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base">{user.nickname}</CardTitle>
                  <Badge>{ROLE_LABEL[user.role]}</Badge>
                </div>
                <CardDescription>{user.email}</CardDescription>
                <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                  点击左侧头像可编辑个人资料
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLogout}
              disabled={loggingOut}
              className="gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              {loggingOut ? "退出中" : "退出"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 text-xs text-[var(--muted-foreground)]">
          {user.school && <Badge variant="secondary">{user.school.name}</Badge>}
          {user.campus && <Badge variant="outline">{user.campus.name}</Badge>}
          {user.major && <Badge variant="outline">{user.major.name}</Badge>}
          {user.studentId && <Badge variant="outline">学号 {user.studentId}</Badge>}
          <Badge variant="outline">贡献积分 {user.contributionScore}</Badge>
        </CardContent>
      </Card>

      {/* 今日限额 */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5 text-[var(--primary)]" />
              今日剩余下载
            </CardDescription>
            <CardTitle className="text-xl flex items-center gap-1.5">
              {quota.download.unlimited ? (
                <span className="inline-flex items-center gap-1 text-[var(--primary)]">
                  <InfinityIcon className="h-5 w-5" />
                  无限制
                </span>
              ) : (
                <>
                  {quota.download.remaining}
                  <span className="text-xs font-normal text-[var(--muted-foreground)]">
                    / {quota.download.limit} 次
                  </span>
                </>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-[var(--muted-foreground)]">
            {quota.download.unlimited
              ? `超级管理员不限次数（今日已用 ${quota.download.used} 次）`
              : "在线预览不限次；24h 重复下载不扣额"}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5">
              <FileCheck2 className="h-3.5 w-3.5 text-[var(--primary)]" />
              今日组题导出
            </CardDescription>
            <CardTitle className="text-xl flex items-center gap-1.5">
              {quota.export.unlimited ? (
                <span className="inline-flex items-center gap-1 text-[var(--primary)]">
                  <InfinityIcon className="h-5 w-5" />
                  无限制
                </span>
              ) : (
                <>
                  {quota.export.remaining}
                  <span className="text-xs font-normal text-[var(--muted-foreground)]">
                    / {quota.export.limit} 次
                  </span>
                </>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-[var(--muted-foreground)]">
            {quota.export.unlimited
              ? `超级管理员不限次数（今日已用 ${quota.export.used} 次）`
              : "支持导出高清 A4 PDF / Markdown"}
          </CardContent>
        </Card>
      </div>

      {/* 功能导航与角色入口 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">常用功能</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Link
            href="/upload"
            className="flex items-center gap-2 rounded-xl border border-[var(--border)] p-3 text-xs font-medium hover:bg-[var(--muted)]"
          >
            <FileUp className="h-4 w-4 text-[var(--primary)]" />
            <span>我的上传</span>
          </Link>
          <Link
            href="/practice"
            className="flex items-center gap-2 rounded-xl border border-[var(--border)] p-3 text-xs font-medium hover:bg-[var(--muted)]"
          >
            <ListChecks className="h-4 w-4 text-[var(--primary)]" />
            <span>我的错题本</span>
          </Link>
          <div className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3 text-xs text-[var(--muted-foreground)]">
            <span className="flex items-center gap-1.5">
              <BookMarked className="h-4 w-4" />
              批注与笔记
            </span>
            <Badge variant="secondary" className="text-[10px]">
              后续上线
            </Badge>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3 text-xs text-[var(--muted-foreground)]">
            <span className="flex items-center gap-1.5">
              <Heart className="h-4 w-4" />
              打赏与鸣谢
            </span>
            <Badge variant="secondary" className="text-[10px]">
              后续上线
            </Badge>
          </div>
        </CardContent>
      </Card>

      {(user.role === "ADMIN" || user.role === "SUPER_ADMIN") && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">管理与审核工作台</CardTitle>
            <CardDescription>根据当前账号角色开放的后台入口</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2.5">
            <Link href="/review">
              <Button type="button" variant="outline" size="sm" className="gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[var(--primary)]" />
                进入审核工作台
              </Button>
            </Link>
            {user.role === "SUPER_ADMIN" && (
              <Link href="/admin">
                <Button type="button" variant="outline" size="sm" className="gap-1.5">
                  <Settings className="h-4 w-4 text-[var(--primary)]" />
                  系统管理与普通管理员设置
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      {/* 点击头像弹出的个人资料编辑弹窗 */}
      {editOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="编辑个人资料"
            onClick={() => setEditOpen(false)}
          >
            <div
              className="w-full max-w-lg rounded-t-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xl sm:rounded-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <div>
                  <h2 className="text-base font-semibold">编辑个人资料</h2>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    修改昵称、学号或所属学校校区专业
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  aria-label="关闭弹窗"
                  className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="mt-4 space-y-3.5">
                {feedback && (
                  <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                    {feedback.text}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs">
                    <span className="text-[var(--muted-foreground)]">昵称 *</span>
                    <input
                      type="text"
                      required
                      maxLength={32}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-sm outline-none focus:border-[var(--primary)]"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <span className="text-[var(--muted-foreground)]">学号（选填）</span>
                    <input
                      type="text"
                      maxLength={32}
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      placeholder="选填"
                      className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-sm outline-none focus:border-[var(--primary)]"
                    />
                  </label>
                </div>

                {schools.length > 0 && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="text-[var(--muted-foreground)]">学校</span>
                      <select
                        value={schoolId}
                        onChange={(e) => {
                          setSchoolId(e.target.value);
                          setCampusId("");
                          setMajorId("");
                        }}
                        className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-sm outline-none focus:border-[var(--primary)]"
                      >
                        <option value="">暂不指定</option>
                        {schools.map((s) => (
                          <option key={s.id} value={s.id}>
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
                          setCampusId(e.target.value);
                          setMajorId("");
                        }}
                        className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-sm outline-none focus:border-[var(--primary)]"
                      >
                        <option value="">暂不指定</option>
                        {activeSchool?.campuses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1 text-xs">
                      <span className="text-[var(--muted-foreground)]">专业</span>
                      <select
                        value={majorId}
                        onChange={(e) => setMajorId(e.target.value)}
                        className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-sm outline-none focus:border-[var(--primary)]"
                      >
                        <option value="">暂不指定</option>
                        {availableMajors.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditOpen(false)}
                  >
                    取消
                  </Button>
                  <Button type="submit" size="sm" disabled={saving} className="gap-1.5">
                    <Save className="h-3.5 w-3.5" />
                    {saving ? "保存中..." : "保存资料"}
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
