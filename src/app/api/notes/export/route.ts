import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RESOURCE_TYPE_LABELS, SEMESTER_LABELS } from "@/lib/resource-labels";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const resourceId = request.nextUrl.searchParams.get("resourceId")?.trim() || "";

  const [notes, annotations] = await Promise.all([
    prisma.resourceNote.findMany({
      where: {
        userId: user.id,
        ...(resourceId ? { resourceId } : {}),
      },
      orderBy: [{ resourceId: "asc" }, { pageNumber: "asc" }, { createdAt: "asc" }],
      include: {
        resource: {
          select: {
            id: true,
            title: true,
            academicYear: true,
            semester: true,
            resourceType: true,
            course: { select: { name: true, code: true } },
          },
        },
      },
    }),
    prisma.resourceAnnotation.findMany({
      where: {
        userId: user.id,
        ...(resourceId ? { resourceId } : {}),
      },
      orderBy: [{ resourceId: "asc" }, { pageNumber: "asc" }, { createdAt: "asc" }],
      include: {
        resource: {
          select: {
            id: true,
            title: true,
            academicYear: true,
            semester: true,
            resourceType: true,
            course: { select: { name: true, code: true } },
          },
        },
      },
    }),
  ]);

  type GroupEntry = {
    resource: {
      id: string;
      title: string;
      academicYear: string;
      semester: keyof typeof SEMESTER_LABELS;
      resourceType: keyof typeof RESOURCE_TYPE_LABELS;
      course: { name: string; code: string };
    };
    notes: typeof notes;
    annotations: typeof annotations;
  };

  const groupMap = new Map<string, GroupEntry>();
  for (const note of notes) {
    const existing = groupMap.get(note.resource.id) ?? {
      resource: note.resource,
      notes: [],
      annotations: [],
    };
    existing.notes.push(note);
    groupMap.set(note.resource.id, existing);
  }
  for (const ann of annotations) {
    const existing = groupMap.get(ann.resource.id) ?? {
      resource: ann.resource,
      notes: [],
      annotations: [],
    };
    existing.annotations.push(ann);
    groupMap.set(ann.resource.id, existing);
  }

  const lines: string[] = [];
  const nowStr = new Date().toISOString().slice(0, 10);
  lines.push(`# 青理知库 QUT-Hub · 个人学习笔记与批注导出`);
  lines.push("");
  lines.push(`- 导出用户：${user.nickname}（${user.email}）`);
  lines.push(`- 导出日期：${nowStr}`);
  lines.push(`- 笔记总数：${notes.length} 条 | 批注总数：${annotations.length} 条`);
  lines.push("");

  if (groupMap.size === 0) {
    lines.push("> 暂无笔记或批注记录。");
  } else {
    for (const group of groupMap.values()) {
      const r = group.resource;
      lines.push(`---`);
      lines.push("");
      lines.push(`## 《${r.course.name}》 ${r.title}`);
      lines.push("");
      lines.push(
        `- 课程代码：\`${r.course.code}\` | 学年学期：${r.academicYear} · ${SEMESTER_LABELS[r.semester]} | 类型：${RESOURCE_TYPE_LABELS[r.resourceType]}`
      );
      lines.push("");

      if (group.notes.length > 0) {
        lines.push(`### 个人笔记 (${group.notes.length})`);
        lines.push("");
        for (const n of group.notes) {
          const pageTag = n.pageNumber ? `[#P${n.pageNumber}] ` : "";
          const heading = n.title ? `${pageTag}${n.title}` : `${pageTag}学习笔记`;
          lines.push(`#### ${heading}`);
          lines.push("");
          lines.push(n.content);
          lines.push("");
        }
      }

      if (group.annotations.length > 0) {
        lines.push(`### 页面批注 (${group.annotations.length})`);
        lines.push("");
        for (const a of group.annotations) {
          const kindLabel = a.type === "HIGHLIGHT" ? "划词高亮" : "坐标图钉";
          lines.push(`- **[#P${a.pageNumber} · ${kindLabel}]**`);
          if (a.selectedText) {
            lines.push(`  > ${a.selectedText.replace(/\n+/g, " ")}`);
          }
          if (a.content) {
            lines.push(`  - 批注：${a.content}`);
          }
          lines.push("");
        }
      }
    }
  }

  const markdown = lines.join("\n");
  const fileName = resourceId
    ? `qut-hub-notes-${resourceId.slice(0, 8)}.md`
    : `qut-hub-all-notes-${nowStr}.md`;

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Cache-Control": "no-store",
    },
  });
}
