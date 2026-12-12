import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  verifySession,
  type SessionPayload,
  type SessionRole,
} from "@/lib/session";

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySession(token);
}

export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      email: true,
      nickname: true,
      studentId: true,
      role: true,
      schoolId: true,
      campusId: true,
      majorId: true,
      dailyDownloadBonus: true,
      contributionScore: true,
      isActive: true,
      createdAt: true,
      school: { select: { id: true, code: true, name: true } },
      campus: { select: { id: true, code: true, name: true } },
      major: { select: { id: true, code: true, name: true } },
    },
  });

  if (!user || !user.isActive) return null;
  return user;
}

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  const isSecure = process.env.AUTH_COOKIE_SECURE === "true";
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: isSecure,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const isSecure = process.env.AUTH_COOKIE_SECURE === "true";
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: isSecure,
  });
}

export function hasRole(
  role: SessionRole | UserRole,
  allowedRoles: readonly (SessionRole | UserRole)[]
): boolean {
  return allowedRoles.includes(role);
}

export async function requireApiRole(
  allowedRoles: readonly UserRole[]
): Promise<
  | { ok: true; user: CurrentUser }
  | { ok: false; response: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "请先登录" }, { status: 401 }),
    };
  }
  if (!hasRole(user.role, allowedRoles)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "权限不足" }, { status: 403 }),
    };
  }
  return { ok: true, user };
}

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface DailyQuota {
  date: string;
  unlimited: boolean;
  download: {
    unlimited: boolean;
    limit: number | null;
    baseLimit: number | null;
    bonus: number;
    used: number;
    remaining: number | null;
  };
  export: {
    unlimited: boolean;
    limit: number | null;
    used: number;
    remaining: number | null;
  };
}

export async function getUserDailyQuota(
  userId: string,
  role: UserRole | SessionRole,
  dailyDownloadBonus: number
): Promise<DailyQuota> {
  const today = getTodayDateString();

  const [usedDownloads, usedExports] = await Promise.all([
    prisma.downloadLog.count({
      where: { userId, logDate: today, quotaDeducted: true },
    }),
    prisma.exportPaper.count({
      where: { userId, logDate: today },
    }),
  ]);

  if (role === "SUPER_ADMIN") {
    return {
      date: today,
      unlimited: true,
      download: {
        unlimited: true,
        limit: null,
        baseLimit: null,
        bonus: dailyDownloadBonus,
        used: usedDownloads,
        remaining: null,
      },
      export: {
        unlimited: true,
        limit: null,
        used: usedExports,
        remaining: null,
      },
    };
  }

  const isAdmin = role === "ADMIN";
  const downloadCfgKey = isAdmin
    ? "admin_daily_download_limit"
    : "daily_download_limit";
  const exportCfgKey = isAdmin
    ? "admin_daily_export_limit"
    : "daily_export_limit";

  const [downloadCfg, exportCfg] = await Promise.all([
    prisma.siteConfig.findUnique({ where: { key: downloadCfgKey } }),
    prisma.siteConfig.findUnique({ where: { key: exportCfgKey } }),
  ]);

  const defaultDownload = isAdmin ? 20 : 5;
  const defaultExport = isAdmin ? 10 : 3;

  const baseDownloadLimit =
    typeof (downloadCfg?.valueJson as { limit?: unknown } | null)?.limit ===
    "number"
      ? (downloadCfg?.valueJson as { limit: number }).limit
      : defaultDownload;
  const exportLimit =
    typeof (exportCfg?.valueJson as { limit?: unknown } | null)?.limit ===
    "number"
      ? (exportCfg?.valueJson as { limit: number }).limit
      : defaultExport;

  const downloadLimit = Math.max(0, baseDownloadLimit + dailyDownloadBonus);

  return {
    date: today,
    unlimited: false,
    download: {
      unlimited: false,
      limit: downloadLimit,
      baseLimit: baseDownloadLimit,
      bonus: dailyDownloadBonus,
      used: usedDownloads,
      remaining: Math.max(0, downloadLimit - usedDownloads),
    },
    export: {
      unlimited: false,
      limit: exportLimit,
      used: usedExports,
      remaining: Math.max(0, exportLimit - usedExports),
    },
  };
}
