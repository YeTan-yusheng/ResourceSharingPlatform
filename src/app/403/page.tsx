import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ForbiddenPage() {
  return (
    <div className="py-8">
      <Card className="mx-auto max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldAlert className="h-5 w-5 text-red-500" />
            403 · 暂无访问权限
          </CardTitle>
          <CardDescription>
            当前账号角色无权访问该页面，如需审核或管理权限请联系系统管理员。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2.5">
          <Link href="/" className="flex-1">
            <Button variant="outline" className="w-full">
              返回首页
            </Button>
          </Link>
          <Link href="/me" className="flex-1">
            <Button className="w-full">个人中心</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
