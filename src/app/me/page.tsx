import { User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function MePage() {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-[var(--primary)]" />
              个人中心与打赏鸣谢
            </CardTitle>
            <Badge variant="secondary">建设中</Badge>
          </div>
          <CardDescription>
            即将提供邮箱注册登录、当日下载与导出剩余额度展示、我的上传/批注笔记/错题本入口，以及赞助鸣谢与账单公示。
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-[var(--muted-foreground)]">
          登录后可同步个人批注、笔记、错题记录与每日下载配额。
        </CardContent>
      </Card>
    </div>
  );
}
