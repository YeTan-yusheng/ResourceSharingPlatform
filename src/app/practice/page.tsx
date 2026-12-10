import { ListChecks } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function PracticePage() {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <ListChecks className="h-5 w-5 text-[var(--primary)]" />
              题库刷题与组卷导出
            </CardTitle>
            <Badge variant="secondary">建设中</Badge>
          </div>
          <CardDescription>
            即将上线按课程刷题、期末限时模拟考、自动错题本、众包纠错以及自由组题导出 A4 PDF。
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-[var(--muted-foreground)]">
          支持 Markdown + KaTeX 数学公式 + 代码块高亮，适配理工科与软件工程课程练习。
        </CardContent>
      </Card>
    </div>
  );
}
