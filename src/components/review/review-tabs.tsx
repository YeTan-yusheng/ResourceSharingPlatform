"use client";

import { useState } from "react";
import { Flag, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { ReportManager } from "./report-manager";
import { ReviewWorkbench } from "./review-workbench";

export function ReviewTabs({
  initialTab = "resources",
}: {
  initialTab?: "resources" | "reports";
}) {
  const [tab, setTab] = useState<"resources" | "reports">(initialTab);

  return (
    <div className="space-y-4">
      <div className="flex gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] p-1">
        <button
          type="button"
          onClick={() => setTab("resources")}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
            tab === "resources"
              ? "bg-[var(--primary)] text-white"
              : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
          )}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          资料审核队列
        </button>
        <button
          type="button"
          onClick={() => setTab("reports")}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
            tab === "reports"
              ? "bg-[var(--primary)] text-white"
              : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
          )}
        >
          <Flag className="h-3.5 w-3.5" />
          侵权举报与下架
        </button>
      </div>

      {tab === "resources" ? <ReviewWorkbench /> : <ReportManager />}
    </div>
  );
}
