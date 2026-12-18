import type { NextRequest } from "next/server";

interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfterSec: number };

const buckets = new Map<string, number[]>();

function pruneBuckets(now: number, maxWindowMs: number) {
  if (buckets.size <= 2000) return;
  for (const [k, stamps] of buckets.entries()) {
    const fresh = stamps.filter((t) => now - t < maxWindowMs);
    if (fresh.length === 0) {
      buckets.delete(k);
    } else {
      buckets.set(k, fresh);
    }
  }
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export function checkRateLimit(
  key: string,
  opts: RateLimitOptions
): RateLimitResult {
  const now = Date.now();
  pruneBuckets(now, opts.windowMs);

  const existing = buckets.get(key) ?? [];
  const active = existing.filter((t) => now - t < opts.windowMs);

  if (active.length >= opts.limit) {
    const oldest = active[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((opts.windowMs - (now - oldest)) / 1000)
    );
    buckets.set(key, active);
    return { allowed: false, retryAfterSec };
  }

  active.push(now);
  buckets.set(key, active);
  return { allowed: true };
}
