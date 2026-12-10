import { redirect } from "next/navigation";
import { Settings } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AdminRoleManager } from "@/components/admin/admin-role-manager";
import { getCurrentUser, hasRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin");
  }
  if (!hasRole(user.role, ["SUPER_ADMIN"])) {
    redirect("/403");
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-[var(--primary)]" />
              系统管理后台
            </CardTitle>
            <Badge>超级管理员</Badge>
          </div>
          <CardDescription>
            当前管理员：{user.nickname}（{user.email}）· 下载与组题导出不限次数
          </CardDescription>
        </CardHeader>
      </Card>

      <AdminRoleManager />
    </div>
  );
}
