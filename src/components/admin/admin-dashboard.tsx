"use client";

import { useState } from "react";
import Link from "next/link";
import { Flag, Gauge, Heart, School, Sparkles, UserCog } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  AiRuntimeStatus,
  DonationConfig,
  QuotaConfig,
} from "@/lib/site-config";
import { AdminRoleManager } from "./admin-role-manager";
import { AdminQuotaConfig } from "./admin-quota-config";
import { AdminSupportManager } from "./admin-support-manager";
import { AdminAiConfig } from "./admin-ai-config";
import { AdminOrgManager } from "./admin-org-manager";

export function AdminDashboard({
  initialQuota,
  initialDonationConfig,
  initialAiStatus,
}: {
  initialQuota: QuotaConfig;
  initialDonationConfig: DonationConfig;
  initialAiStatus: AiRuntimeStatus;
}) {
  const [tab, setTab] = useState<
    "roles" | "org" | "quota" | "support" | "ai"
  >("roles");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] p-1">
        <button
          type="button"
          onClick={() => setTab("roles")}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
            tab === "roles"
              ? "bg-[var(--primary)] text-white"
              : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
          )}
        >
          <UserCog className="h-3.5 w-3.5" />
          普通管理员设置
        </button>
        <button
          type="button"
          onClick={() => setTab("org")}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
            tab === "org"
              ? "bg-[var(--primary)] text-white"
              : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
          )}
        >
          <School className="h-3.5 w-3.5" />
          多校与课程
        </button>
        <button
          type="button"
          onClick={() => setTab("quota")}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
            tab === "quota"
              ? "bg-[var(--primary)] text-white"
              : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
          )}
        >
          <Gauge className="h-3.5 w-3.5" />
          每日配额配置
        </button>
        <button
          type="button"
          onClick={() => setTab("support")}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
            tab === "support"
              ? "bg-[var(--primary)] text-white"
              : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
          )}
        >
          <Heart className="h-3.5 w-3.5" />
          打赏与鸣谢管理
        </button>
        <button
          type="button"
          onClick={() => setTab("ai")}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
            tab === "ai"
              ? "bg-[var(--primary)] text-white"
              : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
          )}
        >
          <Sparkles className="h-3.5 w-3.5" />
          AI 开关与路由
        </button>
        <Link
          href="/review?tab=reports"
          className="inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
        >
          <Flag className="h-3.5 w-3.5" />
          举报下架台
        </Link>
      </div>

      {tab === "roles" && <AdminRoleManager />}
      {tab === "org" && <AdminOrgManager />}
      {tab === "quota" && <AdminQuotaConfig initialQuota={initialQuota} />}
      {tab === "support" && (
        <AdminSupportManager initialDonationConfig={initialDonationConfig} />
      )}
      {tab === "ai" && <AdminAiConfig initialAiStatus={initialAiStatus} />}
    </div>
  );
}
