"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookMarked,
  Download,
  ExternalLink,
  Highlighter,
  MapPin,
  Pencil,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MarkdownMath } from "@/components/markdown/markdown-math";
import { RESOURCE_TYPE_LABELS, SEMESTER_LABELS } from "@/lib/resource-labels";

export interface ManagedResourceSummary {
  id: string;
  title: string;
  academicYear: string;
  semester: keyof typeof SEMESTER_LABELS;
  resourceType: keyof typeof RESOURCE_TYPE_LABELS;
  course: { id: string; code: string; name: string };
}

export interface ManagedNoteItem {
  id: string;
  resourceId: string;
  pageNumber: number | null;
  title: string | null;
  content: string;
  updatedAt: string;
  resource: ManagedResourceSummary;
}

export interface ManagedAnnotationItem {
  id: string;
  resourceId: string;
  pageNumber: number;
  type: "HIGHLIGHT" | "PIN";
  selectedText: string | null;
  color: string;
  content: string;
  updatedAt: string;
  resource: ManagedResourceSummary;
}

export function MyNotesManager({
  initialNotes,
  initialAnnotations,
}: {
  initialNotes: ManagedNoteItem[];
  initialAnnotations: ManagedAnnotationItem[];
}) {
  const [notes, setNotes] = useState<ManagedNoteItem[]>(initialNotes);
  const [annotations, setAnnotations] =
    useState<ManagedAnnotationItem[]>(initialAnnotations);

  const [query, setQuery] = useState("");
  const [courseId, setCourseId] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | "notes" | "annotations">(
    "all"
  );

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPage, setEditPage] = useState<string>("");
  const [editContent, setEditContent] = useState("");
  const [saving, setSaving] = useState(false);

  const courses = useMemo(() => {
    const map = new Map<string, { id: string; code: string; name: string }>();
    for (const n of notes) map.set(n.resource.course.id, n.resource.course);
    for (const a of annotations) map.set(a.resource.course.id, a.resource.course);
    return Array.from(map.values());
  }, [notes, annotations]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const groups = new Map<
      string,
      {
        resource: ManagedResourceSummary;
        notes: ManagedNoteItem[];
        annotations: ManagedAnnotationItem[];
      }
    >();

    if (kindFilter === "all" || kindFilter === "notes") {
      for (const n of notes) {
        if (courseId && n.resource.course.id !== courseId) continue;
        if (
          q &&
          !(n.title || "").toLowerCase().includes(q) &&
          !n.content.toLowerCase().includes(q) &&
          !n.resource.title.toLowerCase().includes(q) &&
          !n.resource.course.name.toLowerCase().includes(q)
        ) {
          continue;
        }
        const entry = groups.get(n.resource.id) ?? {
          resource: n.resource,
          notes: [],
          annotations: [],
        };
        entry.notes.push(n);
        groups.set(n.resource.id, entry);
      }
    }

    if (kindFilter === "all" || kindFilter === "annotations") {
      for (const a of annotations) {
        if (courseId && a.resource.course.id !== courseId) continue;
        if (
          q &&
          !a.content.toLowerCase().includes(q) &&
          !(a.selectedText || "").toLowerCase().includes(q) &&
          !a.resource.title.toLowerCase().includes(q) &&
          !a.resource.course.name.toLowerCase().includes(q)
        ) {
          continue;
        }
        const entry = groups.get(a.resource.id) ?? {
          resource: a.resource,
          notes: [],
          annotations: [],
        };
        entry.annotations.push(a);
        groups.set(a.resource.id, entry);
      }
    }

    return Array.from(groups.values());
  }, [notes, annotations, query, courseId, kindFilter]);

  const startEditNote = (note: ManagedNoteItem) => {
    setEditingNoteId(note.id);
    setEditTitle(note.title ?? "");
    setEditPage(note.pageNumber !== null ? String(note.pageNumber) : "");
    setEditContent(note.content);
  };

  const saveEditNote = async (noteId: string) => {
    if (!editContent.trim()) return;
    setSaving(true);
    try {
      const pageNum = editPage.trim() ? Number.parseInt(editPage, 10) : null;
      const res = await fetch(`/api/notes/${noteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim() || null,
          pageNumber:
            pageNum !== null && Number.isInteger(pageNum) && pageNum >= 1
              ? pageNum
              : null,
          content: editContent.trim(),
        }),
      });
      const data = (await res.json()) as {
        note?: { title: string | null; pageNumber: number | null; content: string; updatedAt: string };
      };
      if (res.ok && data.note) {
        setNotes((prev) =>
          prev.map((n) =>
            n.id === noteId
              ? {
                  ...n,
                  title: data.note!.title,
                  pageNumber: data.note!.pageNumber,
                  content: data.note!.content,
                  updatedAt: data.note!.updatedAt,
                }
              : n
          )
        );
        setEditingNoteId(null);
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteNote = async (noteId: string) => {
    const res = await fetch(`/api/notes/${noteId}`, { method: "DELETE" });
    if (res.ok) {
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    }
  };

  const deleteAnnotation = async (annotationId: string) => {
    const res = await fetch(`/api/annotations/${annotationId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setAnnotations((prev) => prev.filter((a) => a.id !== annotationId));
    }
  };

  return (
    <div className="space-y-4">
      {/* 顶部标题与全量导出 */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <BookMarked className="h-5 w-5 text-[var(--primary)]" />
              我的批注与笔记
            </CardTitle>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              共 {notes.length} 条个人笔记、{annotations.length} 条页面批注 · 点击{" "}
              <code className="rounded bg-[var(--muted)] px-1">#Pn</code> 可直达 PDF
              对应页码
            </p>
          </div>
          <a href="/api/notes/export" download>
            <Button type="button" size="sm" variant="outline" className="gap-1.5">
              <Download className="h-4 w-4" />
              导出全部 Markdown
            </Button>
          </a>
        </CardHeader>

        <CardContent className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[var(--muted-foreground)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索笔记内容、批注或资料标题..."
              className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] pl-8 pr-3 text-xs outline-none focus:border-[var(--primary)]"
            />
          </div>

          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="h-9 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs outline-none focus:border-[var(--primary)]"
          >
            <option value="">全部课程 ({courses.length})</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--muted)] p-0.5 text-xs">
            {(
              [
                ["all", "全部"],
                ["notes", "仅笔记"],
                ["annotations", "仅批注"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setKindFilter(val)}
                className={`flex-1 rounded-md py-1 text-xs font-medium transition-colors ${
                  kindFilter === val
                    ? "bg-[var(--card)] text-[var(--foreground)] shadow-xs"
                    : "text-[var(--muted-foreground)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {grouped.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-xs text-[var(--muted-foreground)]">
            <p>暂无匹配的笔记或批注记录。</p>
            <Link href="/" className="mt-2 inline-block text-[var(--primary)] hover:underline">
              去资料库浏览并开始批注笔记 →
            </Link>
          </CardContent>
        </Card>
      ) : (
        grouped.map((group) => (
          <Card key={group.resource.id}>
            <CardHeader className="flex flex-col gap-2 border-b border-[var(--border)] pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="secondary" className="text-[10px]">
                    {group.resource.course.name}
                  </Badge>
                  <Badge variant="outline" className="text-[10px]">
                    {RESOURCE_TYPE_LABELS[group.resource.resourceType]}
                  </Badge>
                  <span className="text-[11px] text-[var(--muted-foreground)]">
                    {group.resource.academicYear} ·{" "}
                    {SEMESTER_LABELS[group.resource.semester]}
                  </span>
                </div>
                <Link
                  href={`/resources/${group.resource.id}/read`}
                  className="mt-1 block truncate text-sm font-semibold hover:text-[var(--primary)]"
                >
                  {group.resource.title}
                </Link>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={`/api/notes/export?resourceId=${encodeURIComponent(group.resource.id)}`}
                  download
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-xs hover:bg-[var(--muted)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  导出 MD
                </a>
                <Link href={`/resources/${group.resource.id}/read`}>
                  <Button size="sm" variant="outline" className="h-8 gap-1 text-xs">
                    <ExternalLink className="h-3.5 w-3.5" />
                    打开阅读器
                  </Button>
                </Link>
              </div>
            </CardHeader>

            <CardContent className="space-y-3 pt-4">
              {group.notes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3"
                >
                  {editingNoteId === note.id ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="标题（选填）"
                          className="h-8 flex-1 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs"
                        />
                        <input
                          type="number"
                          min={1}
                          max={2000}
                          value={editPage}
                          onChange={(e) => setEditPage(e.target.value)}
                          placeholder="页码"
                          className="h-8 w-20 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2 text-center text-xs"
                        />
                      </div>
                      <textarea
                        rows={4}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--card)] p-2 text-xs"
                      />
                      <div className="flex justify-end gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditingNoteId(null)}
                          className="h-7 gap-1 px-2 text-xs"
                        >
                          <X className="h-3 w-3" />
                          取消
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={saving}
                          onClick={() => saveEditNote(note.id)}
                          className="h-7 gap-1 px-2.5 text-xs"
                        >
                          <Save className="h-3 w-3" />
                          保存
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge className="text-[10px]">笔记</Badge>
                          {note.pageNumber !== null && (
                            <Link
                              href={`/resources/${group.resource.id}/read?page=${note.pageNumber}`}
                              className="rounded bg-[var(--primary)]/10 px-1.5 py-0.5 text-[11px] font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/20"
                            >
                              #P{note.pageNumber}
                            </Link>
                          )}
                          {note.title && (
                            <span className="text-xs font-semibold">
                              {note.title}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditNote(note)}
                            aria-label="编辑笔记"
                            className="rounded p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteNote(note.id)}
                            aria-label="删除笔记"
                            className="rounded p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="mt-2">
                        <MarkdownMath content={note.content} className="text-xs" />
                      </div>
                    </>
                  )}
                </div>
              ))}

              {group.annotations.map((ann) => (
                <div
                  key={ann.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        style={{ backgroundColor: ann.color }}
                        className="inline-block h-2.5 w-2.5 rounded-full"
                      />
                      <Link
                        href={`/resources/${group.resource.id}/read?page=${ann.pageNumber}`}
                        className="rounded bg-[var(--primary)]/10 px-1.5 py-0.5 text-[11px] font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/20"
                      >
                        #P{ann.pageNumber}
                      </Link>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted-foreground)]">
                        {ann.type === "HIGHLIGHT" ? (
                          <>
                            <Highlighter className="h-3 w-3" />
                            划词高亮
                          </>
                        ) : (
                          <>
                            <MapPin className="h-3 w-3" />
                            坐标图钉
                          </>
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteAnnotation(ann.id)}
                      aria-label="删除批注"
                      className="rounded p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {ann.selectedText && (
                    <p className="mt-1.5 rounded bg-[var(--muted)] px-2.5 py-1.5 text-xs text-[var(--muted-foreground)]">
                      “{ann.selectedText}”
                    </p>
                  )}
                  {ann.content && <p className="mt-1.5 text-xs">{ann.content}</p>}
                </div>
              ))}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
