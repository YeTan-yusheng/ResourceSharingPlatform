import { FileUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function UploadPage() {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileUp className="h-5 w-5 text-[var(--primary)]" />
              上传学习资料至公共库
            </CardTitle>
            <Badge variant="secondary">建设中</Badge>
          </div>
          <CardDescription>
            即将提供移动端分步上传表单（标注学年、学期、资料类型与答案情况）、SHA-256 去重及 AI 一键初审 + 人工终审流。
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-[var(--muted-foreground)]">
          资料审核通过后可获得每日下载配额激励，同时禁止上传整本盗版教材与未公开泄密试卷。
        </CardContent>
      </Card>
    </div>
  );
}
