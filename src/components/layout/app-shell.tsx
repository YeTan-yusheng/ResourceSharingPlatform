import type { ReactNode } from "react";
import { TopNav } from "./top-nav";
import { BottomTabBar } from "./bottom-tab-bar";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col bg-[var(--background)] text-[var(--foreground)]">
      <TopNav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-24 md:pb-8">
        {children}
      </main>
      <BottomTabBar />
    </div>
  );
}
