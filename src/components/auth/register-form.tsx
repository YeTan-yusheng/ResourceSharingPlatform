"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface AuthSchoolOption {
  id: string;
  name: string;
  campuses: { id: string; name: string; isDefault: boolean }[];
  majors: { id: string; name: string; campusId: string | null }[];
}

export function RegisterForm({ schools }: { schools: AuthSchoolOption[] }) {
  const router = useRouter();
  const defaultSchool = schools[0];
  const defaultCampus =
    defaultSchool?.campuses.find((c) => c.isDefault) ??
    defaultSchool?.campuses[0];
  const defaultMajor = defaultSchool?.majors[0];

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [studentId, setStudentId] = useState("");
  const [schoolId, setSchoolId] = useState(defaultSchool?.id ?? "");
  const [campusId, setCampusId] = useState(defaultCampus?.id ?? "");
  const [majorId, setMajorId] = useState(defaultMajor?.id ?? "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeSchool = useMemo(
    () => schools.find((s) => s.id === schoolId) ?? schools[0],
    [schools, schoolId]
  );

  const availableMajors = useMemo(() => {
    if (!activeSchool) return [];
    if (!campusId) return activeSchool.majors;
    return activeSchool.majors.filter(
      (m) => !m.campusId || m.campusId === campusId
    );
  }, [activeSchool, campusId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("密码长度至少为 8 位");
      return;
    }
    if (password !== confirmPassword) {
      setError("两次输入的密码不一致");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          nickname: nickname.trim() || undefined,
          studentId: studentId.trim() || undefined,
          schoolId: schoolId || null,
          campusId: campusId || null,
          majorId: majorId || null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        setError(data.error || "注册失败，请稍后重试");
        return;
      }

      router.push("/me");
      router.refresh();
    } catch {
      setError("网络请求异常，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <UserPlus className="h-5 w-5 text-[var(--primary)]" />
          注册新账号
        </CardTitle>
        <CardDescription>
          使用邮箱即可快速注册，昵称、学号与所属院系信息可后续在个人中心随时修改。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">邮箱 *</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm outline-none focus:border-[var(--primary)]"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">密码 *</span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少 8 位"
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">确认密码 *</span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="再次输入密码"
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">昵称（选填）</span>
              <input
                type="text"
                maxLength={32}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="默认取邮箱前缀"
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">学号（选填）</span>
              <input
                type="text"
                maxLength={32}
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                placeholder="仅个人中心展示"
                className="h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm outline-none focus:border-[var(--primary)]"
              />
            </label>
          </div>

          {schools.length > 0 && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 pt-1">
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-[var(--muted-foreground)]">学校</span>
                <select
                  value={schoolId}
                  onChange={(e) => {
                    const nextSchool = schools.find((s) => s.id === e.target.value);
                    setSchoolId(e.target.value);
                    setCampusId(nextSchool?.campuses[0]?.id ?? "");
                    setMajorId(nextSchool?.majors[0]?.id ?? "");
                  }}
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-sm outline-none focus:border-[var(--primary)]"
                >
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

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "正在注册..." : "注册并登录"}
          </Button>

          <p className="text-center text-xs text-[var(--muted-foreground)]">
            已有账号？{" "}
            <Link
              href="/login"
              className="font-medium text-[var(--primary)] hover:underline"
            >
              返回登录
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
