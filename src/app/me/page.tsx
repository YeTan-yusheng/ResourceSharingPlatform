import Link from "next/link";
import { LogIn, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProfilePanel } from "@/components/me/profile-panel";
import type { AuthSchoolOption } from "@/components/auth/register-form";
import { getCurrentUser, getUserDailyQuota } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function MePage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="py-4">
        <Card className="mx-auto max-w-md">
          <CardHeader>
            <CardTitle className="text-lg">个人中心</CardTitle>
            <CardDescription>
              登录后可查看今日下载与组题导出额度、管理我的上传与批注笔记、同步错题本。
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5 sm:flex-row">
            <Link href="/login" className="flex-1">
              <Button className="w-full gap-1.5">
                <LogIn className="h-4 w-4" />
                立即登录
              </Button>
            </Link>
            <Link href="/register" className="flex-1">
              <Button variant="outline" className="w-full gap-1.5">
                <UserPlus className="h-4 w-4" />
                注册账号
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [quota, schoolRows] = await Promise.all([
    getUserDailyQuota(user.id, user.role, user.dailyDownloadBonus),
    prisma.school.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        campuses: { orderBy: { sortOrder: "asc" } },
        majors: { orderBy: { sortOrder: "asc" } },
      },
    }),
  ]);

  const schools: AuthSchoolOption[] = schoolRows.map((s) => ({
    id: s.id,
    name: s.name,
    campuses: s.campuses.map((c) => ({
      id: c.id,
      name: c.name,
      isDefault: c.isDefault,
    })),
    majors: s.majors.map((m) => ({
      id: m.id,
      name: m.name,
      campusId: m.campusId,
    })),
  }));

  return <ProfilePanel user={user} quota={quota} schools={schools} />;
}
