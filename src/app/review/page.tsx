import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ReviewWorkbench } from "@/components/review/review-workbench";
import { getCurrentUser, hasRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/review");
  }
  if (!hasRole(user.role, ["ADMIN", "SUPER_ADMIN"])) {
    redirect("/403");
  }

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
            当前操作人：{user.nickname}（{user.email}）· 支持 AI 一键初审体检、人工元信息核对与高置信绿灯批量放行
          </CardDescription>
        </CardHeader>
      </Card>

      <ReviewWorkbench />
    </div>
  );
}
