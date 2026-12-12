"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookMarked,
  BookOpen,
  FileUp,
  Heart,
  ListChecks,
  LogIn,
  Menu,
  Settings,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, type NavItem } from "./nav-items";

const ICON_MAP: Record<NavItem["key"], React.ComponentType<{ className?: string }>> = {
  resources: BookOpen,
  practice: ListChecks,
  upload: FileUp,
  me: User,
};

interface DrawerUser {
  nickname: string;
  email: string;
  role: "USER" | "ADMIN" | "SUPER_ADMIN";
}

const ROLE_NAME: Record<DrawerUser["role"], string> = {
  USER: "普通用户",
  ADMIN: "普通管理员",
  SUPER_ADMIN: "超级管理员",
};

export function SideDrawer() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<DrawerUser | null>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: DrawerUser } | null) => {
        if (!cancelled) {
          setUser(data?.user ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelled = true;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const drawerNode =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            className="fixed inset-0 z-[100] flex justify-end bg-black/45 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-label="模块切换侧拉栏"
            onClick={() => setOpen(false)}
          >
            <aside
              className="flex h-dvh w-72 max-w-[82vw] flex-col border-l border-[var(--border)] bg-[var(--card)] p-4 shadow-2xl"
              style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <span className="text-sm font-semibold">功能模块切换</span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="关闭侧拉栏"
                  className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 flex-1 space-y-5 overflow-y-auto">
                <div className="space-y-1">
                  <p className="px-2 text-[11px] font-medium text-[var(--muted-foreground)]">
                    基础模块
                  </p>
                  {NAV_ITEMS.map((item) => {
                    const Icon = ICON_MAP[item.key];
                    const active =
                      item.href === "/"
                        ? pathname === "/"
                        : pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                          active
                            ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                            : "text-[var(--foreground)] hover:bg-[var(--muted)]"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                  <Link
                    href="/notes"
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      pathname.startsWith("/notes")
                        ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                        : "text-[var(--foreground)] hover:bg-[var(--muted)]"
                    )}
                  >
                    <BookMarked className="h-4 w-4" />
                    <span>我的笔记</span>
                  </Link>
                  <Link
                    href="/support"
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      pathname.startsWith("/support")
                        ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                        : "text-[var(--foreground)] hover:bg-[var(--muted)]"
                    )}
                  >
                    <Heart className="h-4 w-4 text-rose-500" />
                    <span>打赏与鸣谢</span>
                  </Link>
                </div>

                {(user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") && (
                  <div className="space-y-1">
                    <p className="px-2 text-[11px] font-medium text-[var(--muted-foreground)]">
                      管理与审核
                    </p>
                    <Link
                      href="/review"
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                        pathname.startsWith("/review")
                          ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                          : "text-[var(--foreground)] hover:bg-[var(--muted)]"
                      )}
                    >
                      <ShieldCheck className="h-4 w-4" />
                      <span>审核工作台</span>
                    </Link>
                    {user.role === "SUPER_ADMIN" && (
                      <Link
                        href="/admin"
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                          pathname.startsWith("/admin")
                            ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                            : "text-[var(--foreground)] hover:bg-[var(--muted)]"
                        )}
                      >
                        <Settings className="h-4 w-4" />
                        <span>系统管理与管理员设置</span>
                      </Link>
                    )}
                  </div>
                )}
              </div>

              <div className="border-t border-[var(--border)] pt-3">
                {user ? (
                  <Link
                    href="/me"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between rounded-xl bg-[var(--muted)] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">
                        {user.nickname}
                      </p>
                      <p className="truncate text-[11px] text-[var(--muted-foreground)]">
                        {user.email}
                      </p>
                    </div>
                    <Badge variant="secondary" className="shrink-0 text-[10px]">
                      {ROLE_NAME[user.role]}
                    </Badge>
                  </Link>
                ) : (
                  <Link href="/login" onClick={() => setOpen(false)}>
                    <Button className="w-full gap-1.5" size="sm">
                      <LogIn className="h-4 w-4" />
                      登录 / 注册
                    </Button>
                  </Link>
                )}
              </div>
            </aside>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="打开模块导航侧拉栏"
        title="切换功能模块"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] transition-colors hover:bg-[var(--muted)] active:scale-95"
      >
        <Menu className="h-4 w-4" />
      </button>
      {drawerNode}
    </>
  );
}
