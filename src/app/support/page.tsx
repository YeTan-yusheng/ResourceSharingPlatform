import Link from "next/link";
import { ArrowLeft, ExternalLink, Heart, ReceiptText, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MarkdownMath } from "@/components/markdown/markdown-math";
import { prisma } from "@/lib/prisma";
import { getDonationConfig } from "@/lib/site-config";

export const dynamic = "force-dynamic";

export default async function SupportPage() {
  const [config, donations] = await Promise.all([
    getDonationConfig(),
    prisma.donation.findMany({
      where: { isVisible: true },
      orderBy: [{ donatedAt: "desc" }, { createdAt: "desc" }],
      take: 100,
    }),
  ]);

  const totalYuan = (
    donations.reduce((acc, d) => acc + d.amountCents, 0) / 100
  ).toFixed(2);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回资源首页
        </Link>
        <Badge variant="secondary" className="gap-1">
          <Heart className="h-3 w-3 text-rose-500" />
          校园公益透明运营
        </Badge>
      </div>

      {/* 公益初衷 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Heart className="h-5 w-5 text-rose-500" />
            支持青理知库 QUT-Hub 持续运行
          </CardTitle>
          <CardDescription>
            青理知库是由青岛理工大学同学自发维护的非营利学习资源共享平台。所有资料在线预览、批注笔记与刷题功能均免费开放；您的每一笔赞赏都将用于支付阿里云 ECS 服务器、OSS 对象存储流量与百炼 AI 审核费用。
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {/* 微信赞赏码 */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 text-center">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              微信赞赏码
            </p>
            {config.wechatQrUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={config.wechatQrUrl}
                alt="微信赞赏码"
                className="mt-3 h-44 w-44 rounded-lg border border-[var(--border)] bg-white object-contain p-1"
              />
            ) : (
              <div className="mt-3 flex h-44 w-44 items-center justify-center rounded-lg border border-dashed border-[var(--border)] px-3 text-xs text-[var(--muted-foreground)]">
                管理员尚未配置微信赞赏码
              </div>
            )}
          </div>

          {/* 支付宝收款码 */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 text-center">
            <p className="text-xs font-semibold text-sky-700 dark:text-sky-400">
              支付宝收款码
            </p>
            {config.alipayQrUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={config.alipayQrUrl}
                alt="支付宝收款码"
                className="mt-3 h-44 w-44 rounded-lg border border-[var(--border)] bg-white object-contain p-1"
              />
            ) : (
              <div className="mt-3 flex h-44 w-44 items-center justify-center rounded-lg border border-dashed border-[var(--border)] px-3 text-xs text-[var(--muted-foreground)]">
                管理员尚未配置支付宝收款码
              </div>
            )}
          </div>
        </CardContent>
        {config.afdianUrl && (
          <CardContent className="pt-0">
            <a
              href={config.afdianUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block"
            >
              <Button type="button" variant="outline" size="sm" className="gap-1.5">
                <ExternalLink className="h-3.5 w-3.5" />
                前往爱发电主页支持我们
              </Button>
            </a>
          </CardContent>
        )}
      </Card>

      {/* 月度账单公示 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ReceiptText className="h-4 w-4 text-[var(--primary)]" />
            服务器与运维月度账单公示
          </CardTitle>
        </CardHeader>
        <CardContent>
          <MarkdownMath
            content={
              config.monthlyBillNote ||
              "服务器与存储由青理工同学自费维护，后续将按月公示账单。"
            }
          />
        </CardContent>
      </Card>

      {/* 赞助鸣谢墙 */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-amber-500" />
              赞助鸣谢墙
            </CardTitle>
            <Badge variant="outline">
              累计 {donations.length} 笔 · 共 ¥{totalYuan}
            </Badge>
          </div>
          <CardDescription>
            感谢以下同学与朋友的慷慨支持（人工核对后录入鸣谢榜）
          </CardDescription>
        </CardHeader>
        <CardContent>
          {donations.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--muted-foreground)]">
              暂无公开赞助记录，欢迎成为第一位支持者！
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {donations.map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{d.donorName}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="secondary" className="text-[10px]">
                        {d.channel}
                      </Badge>
                      <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                        ¥{(d.amountCents / 100).toFixed(2)}
                      </span>
                    </div>
                  </div>
                  {d.message && (
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                      “{d.message}”
                    </p>
                  )}
                  <p className="mt-1 text-[10px] text-[var(--muted-foreground)]">
                    {d.donatedAt.toISOString().slice(0, 10)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
