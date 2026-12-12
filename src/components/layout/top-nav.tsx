"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { QutHubLogo } from "@/components/brand/qut-hub-logo";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";
import { SideDrawer } from "./side-drawer";

export function TopNav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--card)]/98 md:bg-[var(--card)]/90 md:backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2.5 font-semibold">
          <QutHubLogo className="h-8 w-8 shrink-0" />
          <div className="flex flex-col leading-none">
            <span className="text-base tracking-tight">青理知库</span>
            <span className="text-[10px] font-normal text-[var(--muted-foreground)]">
              QUT-Hub
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <nav className="hidden md:flex items-center gap-1" aria-label="主导航">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                      : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <SideDrawer />
        </div>
      </div>
    </header>
  );
}
