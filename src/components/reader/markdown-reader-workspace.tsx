"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowLeft, BookMarked, Moon, Sun, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarkdownMath } from "@/components/markdown/markdown-math";
import { cn } from "@/lib/utils";
import { StudyPanel } from "./study-panel";
import type { ReaderAnnotation, ReaderNote } from "./types";

interface MarkdownReaderWorkspaceProps {
  resourceId: string;
  title: string;
  courseName: string;
  content: string;
  isLoggedIn: boolean;
  initialNotes: ReaderNote[];
}

const EMPTY_ANNOTATIONS: ReaderAnnotation[] = [];

export function MarkdownReaderWorkspace({
  resourceId,
  title,
  courseName,
  content,
  isLoggedIn,
  initialNotes,
}: MarkdownReaderWorkspaceProps) {
  const [nightMode, setNightMode] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notes, setNotes] = useState<ReaderNote[]>(initialNotes);

  const handleCreateNote = async (payload: {
    title: string | null;
    pageNumber: number | null;
    content: string;
  }) => {
    const res = await fetch(`/api/resources/${resourceId}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      note?: ReaderNote;
    };
    if (!res.ok || !data.note) {
      throw new Error(data.error || "保存笔记失败");
    }
    setNotes((prev) => [data.note!, ...prev]);
  };

  const handleUpdateNote = async (
    noteId: string,
    payload: { title: string | null; pageNumber: number | null; content: string }
  ) => {
    const res = await fetch(`/api/notes/${noteId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      note?: ReaderNote;
    };
    if (!res.ok || !data.note) {
      throw new Error(data.error || "更新笔记失败");
    }
    setNotes((prev) => prev.map((n) => (n.id === noteId ? data.note! : n)));
  };

  const handleDeleteNote = async (noteId: string) => {
    const res = await fetch(`/api/notes/${noteId}`, { method: "DELETE" });
    if (res.ok) {
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    }
  };

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] md:h-[calc(100dvh-5.5rem)]">
      {/* 顶部工具栏 */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--card)] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href={`/resources/${resourceId}`}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] px-2 text-xs hover:bg-[var(--muted)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">返回详情</span>
          </Link>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold">{title}</p>
            <p className="truncate text-[10px] text-[var(--muted-foreground)]">
              {courseName} · Markdown 在线阅读
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setNightMode((v) => !v)}
            aria-label={nightMode ? "关闭夜间模式" : "开启夜间模式"}
            className="h-8 gap-1 px-2 text-xs"
          >
            {nightMode ? (
              <Sun className="h-3.5 w-3.5 text-amber-500" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {nightMode ? "日间" : "夜间"}
            </span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMobileDrawerOpen(true)}
            className="h-8 gap-1 px-2.5 text-xs lg:hidden"
          >
            <BookMarked className="h-3.5 w-3.5 text-[var(--primary)]" />
            笔记 ({notes.length})
          </Button>
        </div>
      </div>

      {/* 主体：左 Markdown 阅读区 + 右侧 PC 笔记栏 */}
      <div className="flex min-h-0 flex-1">
        <div
          className={cn(
            "min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 transition-colors",
            nightMode ? "bg-slate-950 text-slate-100" : "bg-[var(--background)]"
          )}
        >
          <div
            className={cn(
              "mx-auto max-w-3xl rounded-2xl border p-4 sm:p-7 shadow-xs",
              nightMode
                ? "border-slate-800 bg-slate-900/90 text-slate-100"
                : "border-[var(--border)] bg-[var(--card)]"
            )}
          >
            <MarkdownMath
              content={content}
              className={nightMode ? "text-slate-100" : undefined}
            />
          </div>
        </div>

        <aside className="hidden w-96 shrink-0 border-l border-[var(--border)] bg-[var(--card)] lg:flex lg:flex-col">
          <StudyPanel
            resourceId={resourceId}
            currentPage={1}
            isLoggedIn={isLoggedIn}
            notes={notes}
            annotations={EMPTY_ANNOTATIONS}
            onJumpToPage={() => {}}
            onCreateNote={handleCreateNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onDeleteAnnotation={async () => {}}
          />
        </aside>
      </div>

      {/* 移动端底部笔记抽屉 */}
      {mobileDrawerOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="学习笔记抽屉"
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 z-[100] flex items-end bg-black/45 lg:hidden"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
              className="flex h-[78dvh] w-full flex-col rounded-t-2xl border-t border-[var(--border)] bg-[var(--card)] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5">
                <span className="text-xs font-semibold">个人学习笔记</span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="关闭笔记抽屉"
                  className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <StudyPanel
                  resourceId={resourceId}
                  currentPage={1}
                  isLoggedIn={isLoggedIn}
                  notes={notes}
                  annotations={EMPTY_ANNOTATIONS}
                  onJumpToPage={() => {}}
                  onCreateNote={handleCreateNote}
                  onUpdateNote={handleUpdateNote}
                  onDeleteNote={handleDeleteNote}
                  onDeleteAnnotation={async () => {}}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
