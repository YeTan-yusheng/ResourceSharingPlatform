import type { ReactNode } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { TopNav } from "./top-nav";
import { BottomTabBar } from "./bottom-tab-bar";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col bg-[var(--background)] text-[var(--foreground)]">
      <TopNav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-24 md:pb-8">
        {children}
      </main>
      <footer className="hidden border-t border-[var(--border)] py-3 text-center text-[11px] text-[var(--muted-foreground)] md:block">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4">
          <span>青理知库 QUT-Hub · 青岛理工大学公益学习资源共享平台</span>
          <Link
            href="/support"
            className="inline-flex items-center gap-1 hover:text-[var(--primary)]"
          >
            <Heart className="h-3 w-3 text-rose-500" />
            打赏与鸣谢 / 月度账单公示
          </Link>
        </div>
      </footer>
      <BottomTabBar />
    </div>
  );
}
