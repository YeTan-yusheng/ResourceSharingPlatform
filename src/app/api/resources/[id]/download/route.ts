import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentUser,
  getTodayDateString,
  getUserDailyQuota,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessResource } from "@/lib/resource-access";
import { getStorageAdapter } from "@/lib/storage";

const SIGNED_URL_EXPIRES_SECONDS = 300; // 5 分钟短时效

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录后再下载资料" }, { status: 401 });
  }

  const { id } = await context.params;
  const resource = await prisma.resource.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      status: true,
      uploaderId: true,
      storageKey: true,
      originalFileName: true,
    },
  });

  if (!resource || !canAccessResource(resource, user)) {
    return NextResponse.json({ error: "资料不存在或无权下载" }, { status: 404 });
  }

  const storage = getStorageAdapter();
  const exists = await storage.exists(resource.storageKey);
  if (!exists) {
    return NextResponse.json({ error: "文件在存储中不存在" }, { status: 404 });
  }

  const today = getTodayDateString();
  const cutoff24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const txResult = await prisma.$transaction(async (tx) => {
    // 串行化同一用户的并发下载请求，防止并发刷超每日配额
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`download:${user.id}`}))`;

    const recentLog = await tx.downloadLog.findFirst({
      where: {
        userId: user.id,
        resourceId: resource.id,
        createdAt: { gte: cutoff24h },
      },
      select: { id: true },
    });
    const reusedWithin24h = Boolean(recentLog);

    if (user.role === "SUPER_ADMIN") {
      await tx.downloadLog.create({
        data: {
          userId: user.id,
          resourceId: resource.id,
          logDate: today,
          quotaDeducted: false,
        },
      });
      if (!reusedWithin24h) {
        await tx.resource.update({
          where: { id: resource.id },
          data: { downloadCount: { increment: 1 } },
        });
      }
      return { ok: true as const, deducted: false, reusedWithin24h };
    }

    const isAdmin = user.role === "ADMIN";
    const cfgKey = isAdmin
      ? "admin_daily_download_limit"
      : "daily_download_limit";
    const cfg = await tx.siteConfig.findUnique({ where: { key: cfgKey } });
    const defaultLimit = isAdmin ? 20 : 5;
    const rawLimit = (cfg?.valueJson as { limit?: unknown } | null)?.limit;
    const baseLimit =
      typeof rawLimit === "number" && rawLimit >= 1 ? rawLimit : defaultLimit;
    const totalLimit = Math.max(0, baseLimit + user.dailyDownloadBonus);

    const usedToday = await tx.downloadLog.count({
      where: { userId: user.id, logDate: today, quotaDeducted: true },
    });

    if (!reusedWithin24h && usedToday >= totalLimit) {
      return {
        ok: false as const,
        limit: totalLimit,
        used: usedToday,
      };
    }

    const shouldDeduct = !reusedWithin24h;
    await tx.downloadLog.create({
      data: {
        userId: user.id,
        resourceId: resource.id,
        logDate: today,
        quotaDeducted: shouldDeduct,
      },
    });

    if (!reusedWithin24h) {
      await tx.resource.update({
        where: { id: resource.id },
        data: { downloadCount: { increment: 1 } },
      });
    }

    return {
      ok: true as const,
      deducted: shouldDeduct,
      reusedWithin24h,
    };
  });

  const quota = await getUserDailyQuota(
    user.id,
    user.role,
    user.dailyDownloadBonus
  );

  if (!txResult.ok) {
    return NextResponse.json(
      {
        error: `今日下载次数已达上限（${txResult.used}/${txResult.limit} 次）。在线预览不限次数，欢迎先使用在线预览与批注笔记！`,
        quota,
      },
      { status: 429 }
    );
  }

  const downloadUrl = await storage.getSignedDownloadUrl(
    resource.storageKey,
    SIGNED_URL_EXPIRES_SECONDS,
    resource.originalFileName
  );

  return NextResponse.json({
    downloadUrl,
    expiresInSeconds: SIGNED_URL_EXPIRES_SECONDS,
    fileName: resource.originalFileName,
    deducted: txResult.deducted,
    reusedWithin24h: txResult.reusedWithin24h,
    quota,
  });
}
