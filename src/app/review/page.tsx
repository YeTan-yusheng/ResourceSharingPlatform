import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ReviewTabs } from "@/components/review/review-tabs";
import { getCurrentUser, hasRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/review");
  }
  if (!hasRole(user.role, ["ADMIN", "SUPER_ADMIN"])) {
    redirect("/403");
  }

  const sp = await searchParams;
  const initialTab = sp.tab === "reports" ? "reports" : "resources";

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[var(--primary)]" />
              资料审核工作台
            </CardTitle>
            <Badge>
              {user.role === "SUPER_ADMIN" ? "超级管理员" : "普通管理员"}
            </Badge>
          </div>
          <CardDescription>
            当前操作人：{user.nickname}（{user.email}）· 支持 AI 一键初审体检、人工元信息核对、高置信绿灯批量放行及侵权举报下架
          </CardDescription>
        </CardHeader>
      </Card>

      <ReviewTabs initialTab={initialTab} />
    </div>
  );
}
