"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, ShieldCheck, UserCog } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface AdminUserRow {
  id: string;
  email: string;
  nickname: string;
  studentId: string | null;
  role: "USER" | "ADMIN" | "SUPER_ADMIN";
  isActive: boolean;
  contributionScore: number;
  school: { name: string } | null;
  campus: { name: string } | null;
  major: { name: string } | null;
}

const ROLE_TEXT: Record<AdminUserRow["role"], string> = {
  USER: "普通用户",
  ADMIN: "普通管理员",
  SUPER_ADMIN: "超级管理员",
};

export function AdminRoleManager() {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadUsers = useCallback(async (search: string) => {
    setLoading(true);
    try {
      const qs = search.trim()
        ? `?q=${encodeURIComponent(search.trim())}`
        : "";
      const res = await fetch(`/api/admin/users${qs}`);
      const data = (await res.json().catch(() => ({}))) as {
        users?: AdminUserRow[];
        error?: string;
      };
      if (res.ok && Array.isArray(data.users)) {
        setUsers(data.users);
      } else {
        setMessage({
          type: "error",
          text: data.error || "加载用户列表失败",
        });
      }
    } catch {
      setMessage({ type: "error", text: "网络请求异常" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers("");
  }, [loadUsers]);

  const handleRoleChange = async (
    userId: string,
    nextRole: "USER" | "ADMIN"
  ) => {
    setUpdatingId(userId);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: { id: string; role: AdminUserRow["role"]; nickname: string };
        error?: string;
      };
      if (!res.ok || !data.user) {
        setMessage({ type: "error", text: data.error || "操作失败" });
        return;
      }

      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, role: data.user!.role } : u
        )
      );
      setMessage({
        type: "success",
        text: `已将「${data.user.nickname}」设置为${ROLE_TEXT[data.user.role]}`,
      });
    } catch {
      setMessage({ type: "error", text: "网络请求异常" });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <UserCog className="h-4 w-4 text-[var(--primary)]" />
          普通管理员设置
        </CardTitle>
        <CardDescription>
          普通管理员可进入审核台，且享有高于普通用户的每日下载额度（默认 20 次，可在配额配置中动态调整）；超级管理员不限次数。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadUsers(query);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="按邮箱、昵称或学号搜索用户"
              className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] pl-9 pr-3 text-sm outline-none focus:border-[var(--primary)]"
            />
          </div>
          <Button type="submit" size="sm" variant="outline">
            搜索
          </Button>
        </form>

        {message && (
          <div
            className={
              message.type === "success"
                ? "rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            }
          >
            {message.text}
          </div>
        )}

        {loading ? (
          <p className="py-4 text-center text-xs text-[var(--muted-foreground)]">
            正在加载用户列表...
          </p>
        ) : users.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--muted-foreground)]">
            未找到匹配的用户
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-medium">{u.nickname}</span>
                    <Badge
                      variant={
                        u.role === "SUPER_ADMIN"
                          ? "default"
                          : u.role === "ADMIN"
                            ? "secondary"
                            : "outline"
                      }
                    >
                      {ROLE_TEXT[u.role]}
                    </Badge>
                  </div>
                  <p className="truncate text-xs text-[var(--muted-foreground)]">
                    {u.email}
                    {u.studentId ? ` · 学号 ${u.studentId}` : ""}
                  </p>
                </div>

                <div className="shrink-0">
                  {u.role === "SUPER_ADMIN" ? (
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      最高权限
                    </span>
                  ) : u.role === "ADMIN" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={updatingId === u.id}
                      onClick={() => handleRoleChange(u.id, "USER")}
                    >
                      {updatingId === u.id ? "处理中..." : "撤销管理员"}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={updatingId === u.id}
                      onClick={() => handleRoleChange(u.id, "ADMIN")}
                    >
                      {updatingId === u.id ? "处理中..." : "设为普通管理员"}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
