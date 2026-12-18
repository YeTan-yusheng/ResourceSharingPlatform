import * as React from "react";
import { cn } from "@/lib/utils";

const BADGE_BASE =
  "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium transition-colors";

const BADGE_VARIANT_MAP = {
  default: "bg-[var(--primary)]/10 text-[var(--primary)]",
  secondary: "bg-[var(--muted)] text-[var(--muted-foreground)]",
  outline: "border border-[var(--border)] text-[var(--foreground)]",
} as const;

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: keyof typeof BADGE_VARIANT_MAP;
}

export function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(BADGE_BASE, BADGE_VARIANT_MAP[variant], className)}
      {...props}
    />
  );
}
