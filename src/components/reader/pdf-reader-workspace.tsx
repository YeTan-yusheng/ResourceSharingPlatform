"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  ArrowLeft,
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  Loader2,
  MapPin,
  Maximize2,
  Moon,
  Sun,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PdfPageView } from "./pdf-page-view";
import { StudyPanel } from "./study-panel";
import type {
  NormalizedRect,
  ReaderAnnotation,
  ReaderNote,
  ReaderToolMode,
} from "./types";

interface PdfReaderWorkspaceProps {
  resourceId: string;
  title: string;
  courseName: string;
  initialPage?: number;
  isLoggedIn: boolean;
  initialAnnotations: ReaderAnnotation[];
  initialNotes: ReaderNote[];
}

const EMPTY_ANNOTATIONS: ReaderAnnotation[] = [];

function getTouchDistance(touches: React.TouchList): number {
  if (touches.length < 2) return 0;
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
}

export function PdfReaderWorkspace({
  resourceId,
  title,
  courseName,
  initialPage = 1,
  isLoggedIn,
  initialAnnotations,
  initialNotes,
}: PdfReaderWorkspaceProps) {
  const router = useRouter();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const scrollRafRef = useRef<number | null>(null);
  const pinchStateRef = useRef<{
    startDist: number;
    startScale: number;
    latestRatio: number;
  } | null>(null);

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState(640);

  const [currentPage, setCurrentPage] = useState(Math.max(1, initialPage));
  const [pageInput, setPageInput] = useState(String(Math.max(1, initialPage)));
  const [scale, setScale] = useState(1);
  const [pinchPreviewRatio, setPinchPreviewRatio] = useState(1);
  const [nightMode, setNightMode] = useState(false);
  const [toolMode, setToolMode] = useState<ReaderToolMode>("SELECT");

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [annotations, setAnnotations] =
    useState<ReaderAnnotation[]>(initialAnnotations);
  const [notes, setNotes] = useState<ReaderNote[]>(initialNotes);
  const [focusedAnnotationId, setFocusedAnnotationId] = useState<string | null>(
    null
  );

  const currentPageRef = useRef(currentPage);
  currentPageRef.current = currentPage;

  const annotationsByPage = useMemo(() => {
    const map = new Map<number, ReaderAnnotation[]>();
    for (const ann of annotations) {
      const list = map.get(ann.pageNumber);
      if (list) {
        list.push(ann);
      } else {
        map.set(ann.pageNumber, [ann]);
      }
    }
    return map;
  }, [annotations]);

  // 测量可用宽度
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = el.clientWidth - 24;
      if (w > 200) {
        setContainerWidth(Math.min(w, 820));
      }
    };
    updateWidth();

    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 加载 PDF.js 文档（Range 按页懒加载）
  useEffect(() => {
    let cancelled = false;
    let loadedDoc: PDFDocumentProxy | null = null;
    let loadingTask: ReturnType<typeof import("pdfjs-dist")["getDocument"]> | null =
      null;

    async function loadPdf() {
      try {
        setLoadError(null);
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";

        loadingTask = pdfjsLib.getDocument({
          url: `/api/resources/${resourceId}/preview`,
          cMapUrl: "/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdfjs/standard_fonts/",
          disableAutoFetch: true,
          disableStream: false,
        });

        const doc = await loadingTask.promise;
        if (cancelled) {
          setTimeout(() => {
            doc.destroy().catch(() => null);
          }, 0);
          return;
        }
        loadedDoc = doc;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      } catch (err) {
        if (!cancelled) {
          console.error("[PDF Reader] 加载失败:", err);
          setLoadError("PDF 文档加载失败，请刷新重试或确认该资料已完成预览转换。");
        }
      }
    }

    loadPdf();

    return () => {
      cancelled = true;
      const docToDestroy = loadedDoc;
      const taskToDestroy = loadingTask;
      setTimeout(() => {
        docToDestroy?.destroy().catch(() => null);
        taskToDestroy?.destroy().catch(() => null);
      }, 0);
    };
  }, [resourceId]);

  const registerPageRef = useCallback(
    (pageNumber: number, el: HTMLDivElement | null) => {
      if (el) {
        pageRefs.current.set(pageNumber, el);
      } else {
        pageRefs.current.delete(pageNumber);
      }
    },
    []
  );

  const jumpToPage = useCallback(
    (targetPage: number, focusAnnId?: string) => {
      const clamped = Math.max(1, Math.min(numPages || 1, targetPage));
      setCurrentPage(clamped);
      setPageInput(String(clamped));
      const el = pageRefs.current.get(clamped);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (focusAnnId) {
        setFocusedAnnotationId(focusAnnId);
        setTimeout(() => setFocusedAnnotationId(null), 2400);
      }
      setMobileDrawerOpen(false);
    },
    [numPages]
  );

  // 初始页码自动跳转
  useEffect(() => {
    if (numPages > 0 && initialPage > 1) {
      const target = Math.min(numPages, initialPage);
      const timer = setTimeout(() => {
        jumpToPage(target);
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [numPages, initialPage, jumpToPage]);

  // 滚动追踪当前页码（rAF 节流，避免高频同步回流）
  const handleScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const container = scrollContainerRef.current;
      if (!container || numPages === 0) return;

      const containerTop = container.getBoundingClientRect().top;
      let closestPage = currentPageRef.current;
      let minOffset = Number.POSITIVE_INFINITY;

      for (let p = 1; p <= numPages; p += 1) {
        const el = pageRefs.current.get(p);
        if (!el) continue;
        const dist = Math.abs(el.getBoundingClientRect().top - containerTop - 40);
        if (dist < minOffset) {
          minOffset = dist;
          closestPage = p;
        }
      }

      if (closestPage !== currentPageRef.current) {
        setCurrentPage(closestPage);
        setPageInput(String(closestPage));
      }
    });
  }, [numPages]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  // 移动端双指缩放（手势过程中用 CSS transform 合成预览，松手后再一次性重绘 Canvas）
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      pinchStateRef.current = {
        startDist: getTouchDistance(e.touches),
        startScale: scale,
        latestRatio: 1,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStateRef.current) {
      const dist = getTouchDistance(e.touches);
      if (pinchStateRef.current.startDist > 10) {
        const rawRatio = dist / pinchStateRef.current.startDist;
        const targetScale = Math.max(
          0.6,
          Math.min(2.4, pinchStateRef.current.startScale * rawRatio)
        );
        const clampedRatio = Number(
          (targetScale / pinchStateRef.current.startScale).toFixed(3)
        );
        pinchStateRef.current.latestRatio = clampedRatio;
        setPinchPreviewRatio(clampedRatio);
      }
    }
  };

  const handleTouchEnd = () => {
    if (pinchStateRef.current) {
      const committed = Math.max(
        0.6,
        Math.min(
          2.4,
          Number(
            (pinchStateRef.current.startScale * pinchStateRef.current.latestRatio).toFixed(2)
          )
        )
      );
      if (Math.abs(committed - scale) >= 0.02) {
        setScale(committed);
      }
      pinchStateRef.current = null;
      setPinchPreviewRatio(1);
    }
  };

  const handleRequireLogin = useCallback(() => {
    router.push(`/login?next=${encodeURIComponent(`/resources/${resourceId}/read`)}`);
  }, [router, resourceId]);

  // 批注 CRUD
  const handleCreateHighlight = useCallback(
    async (payload: {
      pageNumber: number;
      selectedText: string;
      rectsJson: NormalizedRect[];
      color: string;
      content: string;
    }) => {
      const res = await fetch(`/api/resources/${resourceId}/annotations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "HIGHLIGHT", ...payload }),
      });
      const data = (await res.json()) as {
        annotation?: ReaderAnnotation;
        error?: string;
      };
      if (!res.ok || !data.annotation) {
        throw new Error(data.error || "保存高亮失败");
      }
      setAnnotations((prev) => [...prev, data.annotation!]);
    },
    [resourceId]
  );

  const handleCreatePin = useCallback(
    async (payload: {
      pageNumber: number;
      posX: number;
      posY: number;
      color: string;
      content: string;
    }) => {
      const res = await fetch(`/api/resources/${resourceId}/annotations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "PIN", ...payload }),
      });
      const data = (await res.json()) as {
        annotation?: ReaderAnnotation;
        error?: string;
      };
      if (!res.ok || !data.annotation) {
        throw new Error(data.error || "保存图钉失败");
      }
      setAnnotations((prev) => [...prev, data.annotation!]);
    },
    [resourceId]
  );

  const handleUpdateAnnotation = useCallback(
    async (id: string, payload: { content?: string; color?: string }) => {
      const res = await fetch(`/api/annotations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        annotation?: ReaderAnnotation;
        error?: string;
      };
      if (!res.ok || !data.annotation) {
        throw new Error(data.error || "更新批注失败");
      }
      setAnnotations((prev) =>
        prev.map((a) => (a.id === id ? data.annotation! : a))
      );
    },
    []
  );

  const handleDeleteAnnotation = useCallback(async (id: string) => {
    const res = await fetch(`/api/annotations/${id}`, { method: "DELETE" });
    if (res.ok) {
      setAnnotations((prev) => prev.filter((a) => a.id !== id));
    }
  }, []);

  // 笔记 CRUD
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
    const data = (await res.json()) as { note?: ReaderNote; error?: string };
    if (!res.ok || !data.note) {
      throw new Error(data.error || "创建笔记失败");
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
    const data = (await res.json()) as { note?: ReaderNote; error?: string };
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
    <div className="flex h-[calc(100dvh-10.5rem)] min-h-[480px] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] md:h-[calc(100dvh-6.5rem)]">
      {/* 顶部工具栏 */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--card)] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href={`/resources/${resourceId}`}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] hover:bg-[var(--muted)]"
            title="返回资料详情"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold sm:text-sm">{title}</p>
            <p className="truncate text-[11px] text-[var(--muted-foreground)]">
              {courseName} · 在线预览不限次数
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* 页码导航 */}
          <div className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-1.5 py-0.5 text-xs">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => jumpToPage(currentPage - 1)}
              className="rounded p-0.5 disabled:opacity-35"
              title="上一页"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number.parseInt(pageInput, 10);
                if (Number.isFinite(parsed)) jumpToPage(parsed);
              }}
              className="flex items-center gap-1"
            >
              <input
                type="number"
                min={1}
                max={Math.max(1, numPages)}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                className="h-5 w-10 rounded bg-transparent text-center text-xs outline-none"
              />
              <span className="text-[var(--muted-foreground)]">
                / {numPages || "-"}
              </span>
            </form>
            <button
              type="button"
              disabled={numPages > 0 && currentPage >= numPages}
              onClick={() => jumpToPage(currentPage + 1)}
              className="rounded p-0.5 disabled:opacity-35"
              title="下一页"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 缩放控制 */}
          <div className="hidden items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-1.5 py-0.5 text-xs sm:flex">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))))}
              className="rounded p-0.5 hover:bg-[var(--muted)]"
              title="缩小"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-10 text-center text-[11px]">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(2.4, Number((s + 0.15).toFixed(2))))}
              className="rounded p-0.5 hover:bg-[var(--muted)]"
              title="放大"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setScale(1)}
              className="rounded p-0.5 hover:bg-[var(--muted)]"
              title="适应宽度"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>

          {/* 划词 / 图钉模式切换 */}
          <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--muted)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setToolMode("SELECT")}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium",
                toolMode === "SELECT"
                  ? "bg-[var(--card)] text-[var(--primary)] shadow-xs"
                  : "text-[var(--muted-foreground)]"
              )}
              title="划词高亮模式"
            >
              <Highlighter className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">划词</span>
            </button>
            <button
              type="button"
              onClick={() => setToolMode("PIN")}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium",
                toolMode === "PIN"
                  ? "bg-[var(--card)] text-[var(--primary)] shadow-xs"
                  : "text-[var(--muted-foreground)]"
              )}
              title="扫描件图钉批注模式"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">图钉</span>
            </button>
          </div>

          {/* 夜间模式 */}
          <button
            type="button"
            onClick={() => setNightMode((v) => !v)}
            aria-label="切换夜间护眼模式"
            title="切换夜间护眼模式"
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)]",
              nightMode
                ? "bg-[var(--primary)] text-white"
                : "bg-[var(--background)] hover:bg-[var(--muted)]"
            )}
          >
            {nightMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* 移动端笔记抽屉开关 */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setMobileDrawerOpen(true)}
            className="h-8 gap-1 px-2.5 text-xs lg:hidden"
          >
            <BookMarked className="h-3.5 w-3.5 text-[var(--primary)]" />
            <span>笔记 ({notes.length + annotations.length})</span>
          </Button>
        </div>
      </div>

      {/* 主阅读区：PC 左右分栏 + 手机全宽 */}
      <div className="flex min-h-0 flex-1">
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className={cn(
            "flex-1 overflow-auto p-3 sm:p-5",
            nightMode ? "bg-slate-950" : "bg-[var(--muted)]/50"
          )}
        >
          {loadError ? (
            <div className="mx-auto mt-10 max-w-md rounded-xl border border-red-200 bg-red-50 p-4 text-center text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {loadError}
            </div>
          ) : !pdfDoc ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-[var(--muted-foreground)]">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--primary)]" />
              <span>正在通过 Range 分片加载 PDF 文档...</span>
            </div>
          ) : (
            <div
              className="flex flex-col items-center gap-4 pb-8"
              style={
                pinchPreviewRatio !== 1
                  ? {
                      transform: `scale(${pinchPreviewRatio})`,
                      transformOrigin: "top center",
                    }
                  : undefined
              }
            >
              {Array.from({ length: numPages }, (_, idx) => idx + 1).map(
                (pageNum) => (
                  <PdfPageView
                    key={pageNum}
                    pdfDoc={pdfDoc}
                    pageNumber={pageNum}
                    containerWidth={containerWidth}
                    scale={scale}
                    nightMode={nightMode}
                    toolMode={toolMode}
                    canEdit={isLoggedIn}
                    annotations={
                      annotationsByPage.get(pageNum) ?? EMPTY_ANNOTATIONS
                    }
                    focusedAnnotationId={focusedAnnotationId}
                    onRegisterPageRef={registerPageRef}
                    onCreateHighlight={handleCreateHighlight}
                    onCreatePin={handleCreatePin}
                    onUpdateAnnotation={handleUpdateAnnotation}
                    onDeleteAnnotation={handleDeleteAnnotation}
                    onRequireLogin={handleRequireLogin}
                  />
                )
              )}
            </div>
          )}
        </div>

        {/* PC 端右侧笔记批注分栏 */}
        <aside className="hidden w-[360px] shrink-0 border-l border-[var(--border)] bg-[var(--card)] lg:flex lg:flex-col xl:w-[400px]">
          <StudyPanel
            resourceId={resourceId}
            currentPage={currentPage}
            isLoggedIn={isLoggedIn}
            notes={notes}
            annotations={annotations}
            onJumpToPage={jumpToPage}
            onCreateNote={handleCreateNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onDeleteAnnotation={handleDeleteAnnotation}
          />
        </aside>
      </div>

      {/* 手机端底部抽屉（Portal 挂载，防顶栏截断） */}
      {mobileDrawerOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex flex-col justify-end bg-black/45 lg:hidden"
            onClick={() => setMobileDrawerOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex h-[78dvh] w-full flex-col rounded-t-2xl border-t border-[var(--border)] bg-[var(--card)] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5">
                <span className="text-xs font-semibold">
                  个人笔记与页面批注 · 第 {currentPage} 页
                </span>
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
                  currentPage={currentPage}
                  isLoggedIn={isLoggedIn}
                  notes={notes}
                  annotations={annotations}
                  onJumpToPage={jumpToPage}
                  onCreateNote={handleCreateNote}
                  onUpdateNote={handleUpdateNote}
                  onDeleteNote={handleDeleteNote}
                  onDeleteAnnotation={handleDeleteAnnotation}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
