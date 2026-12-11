"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookMarked,
  Download,
  Highlighter,
  LogIn,
  MapPin,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MarkdownMath } from "@/components/markdown/markdown-math";
import { cn } from "@/lib/utils";
import type { ReaderAnnotation, ReaderNote } from "./types";

interface StudyPanelProps {
  resourceId: string;
  currentPage: number;
  isLoggedIn: boolean;
  notes: ReaderNote[];
  annotations: ReaderAnnotation[];
  onJumpToPage: (pageNumber: number, focusAnnotationId?: string) => void;
  onCreateNote: (payload: {
    title: string | null;
    pageNumber: number | null;
    content: string;
  }) => Promise<void>;
  onUpdateNote: (
    noteId: string,
    payload: { title: string | null; pageNumber: number | null; content: string }
  ) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onDeleteAnnotation: (annotationId: string) => Promise<void>;
}

export function StudyPanel({
  resourceId,
  currentPage,
  isLoggedIn,
  notes,
  annotations,
  onJumpToPage,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onDeleteAnnotation,
}: StudyPanelProps) {
  const [tab, setTab] = useState<"notes" | "annotations">("notes");
  const [editorMode, setEditorMode] = useState<"write" | "preview">("write");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [bindPage, setBindPage] = useState(true);
  const [pageInput, setPageInput] = useState(currentPage);
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const openCreate = () => {
    setEditingNoteId(null);
    setTitle("");
    setBindPage(true);
    setPageInput(currentPage);
    setContent("");
    setEditorMode("write");
    setErrorMsg(null);
    setComposerOpen(true);
  };

  const openEdit = (note: ReaderNote) => {
    setEditingNoteId(note.id);
    setTitle(note.title ?? "");
    setBindPage(note.pageNumber !== null);
    setPageInput(note.pageNumber ?? currentPage);
    setContent(note.content);
    setEditorMode("write");
    setErrorMsg(null);
    setComposerOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      setErrorMsg("请输入笔记正文（支持 Markdown 与 LaTeX 公式）");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        title: title.trim() || null,
        pageNumber: bindPage ? Math.max(1, pageInput) : null,
        content: content.trim(),
      };

      if (editingNoteId) {
        await onUpdateNote(editingNoteId, payload);
      } else {
        await onCreateNote(payload);
      }
      setComposerOpen(false);
      setEditingNoteId(null);
      setContent("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <BookMarked className="h-8 w-8 text-[var(--primary)]" />
        <div>
          <p className="text-sm font-semibold">登录后解锁个人批注与笔记</p>
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
            支持电子 PDF 划词高亮、扫描件坐标图钉、关联页码的 Markdown + KaTeX 笔记与导出。
          </p>
        </div>
        <Link href={`/login?next=/resources/${resourceId}/read`}>
          <Button size="sm" className="gap-1.5">
            <LogIn className="h-4 w-4" />
            立即登录
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* 顶部 Tab 与导出按钮 */}
      <div className="flex items-center justify-between border-b border-[var(--border)] px-3 py-2">
        <div className="flex items-center gap-1 rounded-lg bg-[var(--muted)] p-0.5">
          <button
            type="button"
            onClick={() => setTab("notes")}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              tab === "notes"
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-xs"
                : "text-[var(--muted-foreground)]"
            )}
          >
            笔记 ({notes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("annotations")}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              tab === "annotations"
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-xs"
                : "text-[var(--muted-foreground)]"
            )}
          >
            批注 ({annotations.length})
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <a
            href={`/api/notes/export?resourceId=${encodeURIComponent(resourceId)}`}
            download
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border)] px-2 text-[11px] font-medium hover:bg-[var(--muted)]"
          >
            <Download className="h-3 w-3" />
            导出 MD
          </a>
          {tab === "notes" && (
            <Button
              type="button"
              size="sm"
              onClick={openCreate}
              className="h-7 gap-1 px-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              记笔记
            </Button>
          )}
        </div>
      </div>

      {/* 内容区 */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {tab === "notes" && composerOpen && (
          <form
            onSubmit={handleSubmit}
            className="space-y-2.5 rounded-xl border border-[var(--primary)]/40 bg-[var(--muted)]/40 p-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">
                {editingNoteId ? "编辑笔记" : "新建学习笔记"}
              </span>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="rounded p-0.5 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {errorMsg && (
              <p className="rounded bg-red-50 px-2 py-1 text-[11px] text-red-600 dark:bg-red-950/40 dark:text-red-300">
                {errorMsg}
              </p>
            )}

            <input
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="标题（选填，例如：洛必达法则易错点）"
              className="h-8 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs outline-none focus:border-[var(--primary)]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={bindPage}
                  onChange={(e) => {
                    setBindPage(e.target.checked);
                    if (e.target.checked && pageInput < 1) {
                      setPageInput(currentPage);
                    }
                  }}
                />
                <span>绑定页码</span>
                {bindPage && (
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    value={pageInput}
                    onChange={(e) => setPageInput(Number(e.target.value) || 1)}
                    className="h-6 w-14 rounded border border-[var(--border)] bg-[var(--background)] px-1.5 text-center text-xs"
                  />
                )}
              </label>

              <div className="flex items-center gap-1 rounded bg-[var(--background)] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setEditorMode("write")}
                  className={cn(
                    "rounded px-2 py-0.5",
                    editorMode === "write" && "bg-[var(--primary)] text-white"
                  )}
                >
                  编辑
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode("preview")}
                  className={cn(
                    "rounded px-2 py-0.5",
                    editorMode === "preview" && "bg-[var(--primary)] text-white"
                  )}
                >
                  公式预览
                </button>
              </div>
            </div>

            {editorMode === "write" ? (
              <textarea
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="支持 Markdown 与 KaTeX 公式，例如：$f(x)=\\int_a^b g(t)dt$"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2 text-xs outline-none focus:border-[var(--primary)]"
              />
            ) : (
              <div className="min-h-24 rounded-lg border border-[var(--border)] bg-[var(--background)] p-2.5">
                {content.trim() ? (
                  <MarkdownMath content={content} />
                ) : (
                  <p className="text-xs text-[var(--muted-foreground)]">暂无内容可预览</p>
                )}
              </div>
            )}

            <div className="flex justify-end gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setComposerOpen(false)}
                className="h-7 px-2 text-xs"
              >
                取消
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={saving}
                className="h-7 gap-1 px-2.5 text-xs"
              >
                <Save className="h-3 w-3" />
                {saving ? "保存中" : "保存笔记"}
              </Button>
            </div>
          </form>
        )}

        {tab === "notes" && (
          <>
            {notes.length === 0 && !composerOpen ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-5 text-center text-xs text-[var(--muted-foreground)]">
                暂无笔记，点击右上角「记笔记」记录当前第 {currentPage} 页的推导或错题心得。
              </div>
            ) : (
              notes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {note.pageNumber !== null && (
                        <button
                          type="button"
                          onClick={() => onJumpToPage(note.pageNumber!)}
                          className="rounded bg-[var(--primary)]/10 px-1.5 py-0.5 text-[11px] font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/20"
                          title="点击跳回对应页码"
                        >
                          #P{note.pageNumber}
                        </button>
                      )}
                      {note.title && (
                        <span className="text-xs font-semibold">{note.title}</span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(note)}
                        aria-label="编辑笔记"
                        className="rounded p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteNote(note.id)}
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
                </div>
              ))
            )}
          </>
        )}

        {tab === "annotations" && (
          <>
            {annotations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-5 text-center text-xs text-[var(--muted-foreground)]">
                暂无页面批注。电子版可直接划选文字高亮；扫描件可切换「图钉」模式点击页面打点记录。
              </div>
            ) : (
              annotations.map((ann) => (
                <div
                  key={ann.id}
                  onClick={() => onJumpToPage(ann.pageNumber, ann.id)}
                  className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 transition-colors hover:border-[var(--primary)]/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        style={{ backgroundColor: ann.color }}
                        className="inline-block h-2.5 w-2.5 rounded-full"
                      />
                      <Badge variant="secondary" className="text-[10px]">
                        #P{ann.pageNumber}
                      </Badge>
                      <span className="inline-flex items-center gap-0.5 text-[11px] text-[var(--muted-foreground)]">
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
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteAnnotation(ann.id);
                      }}
                      aria-label="删除批注"
                      className="rounded p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {ann.selectedText && (
                    <p className="mt-1.5 line-clamp-2 rounded bg-[var(--muted)] px-2 py-1 text-[11px] text-[var(--muted-foreground)]">
                      “{ann.selectedText}”
                    </p>
                  )}
                  {ann.content && (
                    <p className="mt-1.5 text-xs text-[var(--foreground)]">
                      {ann.content}
                    </p>
                  )}
                </div>
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
}
