"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { Check, Highlighter, MapPin, MessageSquarePlus, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ANNOTATION_COLORS,
  type NormalizedRect,
  type ReaderAnnotation,
  type ReaderToolMode,
} from "./types";

interface PdfPageViewProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  containerWidth: number;
  scale: number;
  nightMode: boolean;
  toolMode: ReaderToolMode;
  canEdit: boolean;
  annotations: ReaderAnnotation[];
  focusedAnnotationId: string | null;
  onRegisterPageRef: (pageNumber: number, el: HTMLDivElement | null) => void;
  onCreateHighlight: (payload: {
    pageNumber: number;
    selectedText: string;
    rectsJson: NormalizedRect[];
    color: string;
    content: string;
  }) => Promise<void>;
  onCreatePin: (payload: {
    pageNumber: number;
    posX: number;
    posY: number;
    color: string;
    content: string;
  }) => Promise<void>;
  onUpdateAnnotation: (
    id: string,
    payload: { content?: string; color?: string }
  ) => Promise<void>;
  onDeleteAnnotation: (id: string) => Promise<void>;
  onRequireLogin: () => void;
}

interface PendingHighlightDraft {
  selectedText: string;
  rects: NormalizedRect[];
}

interface PendingPinDraft {
  posX: number;
  posY: number;
}

export const PdfPageView = memo(function PdfPageView({
  pdfDoc,
  pageNumber,
  containerWidth,
  scale,
  nightMode,
  toolMode,
  canEdit,
  annotations,
  focusedAnnotationId,
  onRegisterPageRef,
  onCreateHighlight,
  onCreatePin,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onRequireLogin,
}: PdfPageViewProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);

  const [isVisible, setIsVisible] = useState(pageNumber <= 2);
  const [aspectRatio, setAspectRatio] = useState(1.4142);
  const [rendering, setRendering] = useState(false);

  const [liveSelection, setLiveSelection] =
    useState<PendingHighlightDraft | null>(null);
  const [pendingHighlight, setPendingHighlight] =
    useState<PendingHighlightDraft | null>(null);
  const [pendingPin, setPendingPin] = useState<PendingPinDraft | null>(null);
  const [draftColor, setDraftColor] = useState<string>(ANNOTATION_COLORS[0].value);
  const [draftContent, setDraftContent] = useState("");
  const [saving, setSaving] = useState(false);

  const [activeAnnId, setActiveAnnId] = useState<string | null>(null);
  const [editingAnnContent, setEditingAnnContent] = useState("");

  useEffect(() => {
    onRegisterPageRef(pageNumber, wrapperRef.current);
    return () => onRegisterPageRef(pageNumber, null);
  }, [pageNumber, onRegisterPageRef]);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsVisible(entry.isIntersecting);
        }
      },
      { rootMargin: "450px 0px", threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const targetCssWidth = Math.max(
    260,
    Math.floor((containerWidth > 0 ? containerWidth : 340) * scale)
  );
  const targetCssHeight = Math.round(targetCssWidth * aspectRatio);

  useEffect(() => {
    if (!isVisible) return;

    let cancelled = false;
    let renderTask: RenderTask | null = null;
    let textLayerInstance: { cancel: () => void } | null = null;

    async function renderPage() {
      setRendering(true);
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const ratio = baseViewport.height / baseViewport.width;
        if (Number.isFinite(ratio) && ratio > 0) {
          setAspectRatio(ratio);
        }

        const cssScale = targetCssWidth / baseViewport.width;
        const viewport = page.getViewport({ scale: cssScale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
        });
        await renderTask.promise;
        if (cancelled) return;

        const textDiv = textLayerRef.current;
        if (textDiv) {
          textDiv.innerHTML = "";
          textDiv.style.setProperty("--scale-factor", String(viewport.scale));
          const textContent = await page.getTextContent();
          if (cancelled) return;

          const pdfjsLib = await import("pdfjs-dist");
          if (cancelled) return;

          const layer = new pdfjsLib.TextLayer({
            textContentSource: textContent,
            container: textDiv,
            viewport,
          });
          textLayerInstance = layer;
          await layer.render();
        }
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (name !== "RenderingCancelledException" && name !== "AbortException") {
          console.error(`[PDF Page ${pageNumber}] 渲染失败:`, err);
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    }

    renderPage();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // ignore
      }
      try {
        textLayerInstance?.cancel();
      } catch {
        // ignore
      }
    };
  }, [isVisible, pdfDoc, pageNumber, targetCssWidth]);

  // 提取当前页文本层的有效选区
  const extractPageSelection = useCallback((): PendingHighlightDraft | null => {
    const textEl = textLayerRef.current;
    const pageEl = wrapperRef.current;
    if (!textEl || !pageEl) return null;

    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      return null;
    }

    const selectedText = selection.toString().trim();
    if (!selectedText) return null;

    const range = selection.getRangeAt(0);
    const inPage =
      textEl.contains(range.commonAncestorContainer) ||
      textEl.contains(range.startContainer) ||
      textEl.contains(range.endContainer);
    if (!inPage) {
      return null;
    }

    const pageRect = pageEl.getBoundingClientRect();
    if (pageRect.width <= 0 || pageRect.height <= 0) return null;

    const rawRects = Array.from(range.getClientRects());
    const normalized: NormalizedRect[] = [];

    for (const r of rawRects) {
      if (r.width < 2 || r.height < 2) continue;
      const left = Math.max(pageRect.left, r.left);
      const top = Math.max(pageRect.top, r.top);
      const right = Math.min(pageRect.right, r.right);
      const bottom = Math.min(pageRect.bottom, r.bottom);
      if (right - left < 2 || bottom - top < 2) continue;

      const x = Math.max(0, Math.min(1, (left - pageRect.left) / pageRect.width));
      const y = Math.max(0, Math.min(1, (top - pageRect.top) / pageRect.height));
      const w = Math.max(0.005, Math.min(1 - x, (right - left) / pageRect.width));
      const h = Math.max(0.005, Math.min(1 - y, (bottom - top) / pageRect.height));
      normalized.push({
        x: Number(x.toFixed(4)),
        y: Number(y.toFixed(4)),
        w: Number(w.toFixed(4)),
        h: Number(h.toFixed(4)),
      });
      if (normalized.length >= 50) break;
    }

    if (normalized.length === 0) return null;

    return {
      selectedText: selectedText.slice(0, 1800),
      rects: normalized,
    };
  }, []);

  // 监听全局 selectionchange（仅当前可见页在划词模式下激活，减少长文档监听器数量）
  useEffect(() => {
    if (!isVisible || toolMode !== "SELECT") {
      setLiveSelection(null);
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    const syncSelection = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const draft = extractPageSelection();
        setLiveSelection(draft);
      }, 120);
    };

    document.addEventListener("selectionchange", syncSelection);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("selectionchange", syncSelection);
    };
  }, [isVisible, toolMode, extractPageSelection]);

  const handleSelectionEnd = () => {
    if (toolMode !== "SELECT") return;
    setTimeout(() => {
      const draft = extractPageSelection();
      setLiveSelection(draft);
    }, 50);
  };

  const clearSelection = () => {
    setLiveSelection(null);
    window.getSelection()?.removeAllRanges();
  };

  const handleQuickHighlight = async (color: string) => {
    if (!liveSelection) return;
    if (!canEdit) {
      clearSelection();
      onRequireLogin();
      return;
    }

    setSaving(true);
    try {
      await onCreateHighlight({
        pageNumber,
        selectedText: liveSelection.selectedText,
        rectsJson: liveSelection.rects,
        color,
        content: "",
      });
      clearSelection();
    } finally {
      setSaving(false);
    }
  };

  const openHighlightModalFromSelection = () => {
    if (!liveSelection) return;
    if (!canEdit) {
      clearSelection();
      onRequireLogin();
      return;
    }
    setPendingPin(null);
    setActiveAnnId(null);
    setDraftContent("");
    setPendingHighlight(liveSelection);
    clearSelection();
  };

  const handlePageClickForPin = (e: React.MouseEvent<HTMLDivElement>) => {
    if (toolMode !== "PIN") return;
    if ((e.target as HTMLElement).closest("[data-ann-interactive='true']")) {
      return;
    }

    if (!canEdit) {
      onRequireLogin();
      return;
    }

    const pageEl = wrapperRef.current;
    if (!pageEl) return;
    const rect = pageEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const posX = Number(
      Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width)).toFixed(4)
    );
    const posY = Number(
      Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height)).toFixed(4)
    );

    setPendingHighlight(null);
    setActiveAnnId(null);
    setDraftContent("");
    setPendingPin({ posX, posY });
  };

  const submitHighlight = async () => {
    if (!pendingHighlight) return;
    setSaving(true);
    try {
      await onCreateHighlight({
        pageNumber,
        selectedText: pendingHighlight.selectedText,
        rectsJson: pendingHighlight.rects,
        color: draftColor,
        content: draftContent.trim(),
      });
      setPendingHighlight(null);
      setDraftContent("");
    } finally {
      setSaving(false);
    }
  };

  const submitPin = async () => {
    if (!pendingPin || !draftContent.trim()) return;
    setSaving(true);
    try {
      await onCreatePin({
        pageNumber,
        posX: pendingPin.posX,
        posY: pendingPin.posY,
        color: draftColor,
        content: draftContent.trim(),
      });
      setPendingPin(null);
      setDraftContent("");
    } finally {
      setSaving(false);
    }
  };

  const activeAnnotation = annotations.find((a) => a.id === activeAnnId) ?? null;
  const canPortal = typeof document !== "undefined";

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        ref={wrapperRef}
        onMouseUp={handleSelectionEnd}
        onTouchEnd={handleSelectionEnd}
        onClick={handlePageClickForPin}
        style={{
          width: `${targetCssWidth}px`,
          height: `${targetCssHeight}px`,
        }}
        className={cn(
          "relative overflow-hidden rounded-lg border border-[var(--border)] bg-white shadow-sm",
          toolMode === "PIN" && "cursor-crosshair select-none"
        )}
      >
        {isVisible ? (
          <>
            <canvas
              ref={canvasRef}
              className={cn(
                "block h-full w-full transition-[filter] duration-200",
                nightMode && "invert-[0.88] hue-rotate-180 contrast-95"
              )}
            />
            <div
              ref={textLayerRef}
              className={cn(
                "pdf-text-layer",
                toolMode === "PIN" ? "pointer-events-none select-none" : "select-text"
              )}
            />
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[var(--muted)]/40 text-xs text-[var(--muted-foreground)]">
            第 {pageNumber} 页（滚动至此自动加载）
          </div>
        )}

        {rendering && isVisible && (
          <div className="pointer-events-none absolute right-2 top-2 z-20 rounded bg-black/55 px-2 py-0.5 text-[10px] text-white">
            渲染中...
          </div>
        )}

        {/* 高亮矩形叠加层（仅已有高亮块本身接收点击，避免阻挡全页划词） */}
        <div className="pointer-events-none absolute inset-0 z-[3]">
          {annotations
            .filter((a) => a.type === "HIGHLIGHT" && Array.isArray(a.rectsJson))
            .map((ann) =>
              (ann.rectsJson || []).map((r, idx) => (
                <button
                  key={`${ann.id}-${idx}`}
                  type="button"
                  data-ann-interactive="true"
                  title={ann.content || ann.selectedText || "查看高亮批注"}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPendingHighlight(null);
                    setPendingPin(null);
                    setActiveAnnId(ann.id);
                    setEditingAnnContent(ann.content);
                  }}
                  style={{
                    left: `${r.x * 100}%`,
                    top: `${r.y * 100}%`,
                    width: `${r.w * 100}%`,
                    height: `${r.h * 100}%`,
                    backgroundColor: ann.color,
                  }}
                  className={cn(
                    "pointer-events-auto absolute rounded-[2px] opacity-35 transition-opacity hover:opacity-55",
                    focusedAnnotationId === ann.id && "ring-2 ring-[var(--primary)] opacity-60"
                  )}
                />
              ))
            )}
        </div>

        {/* 图钉坐标批注叠加层 */}
        <div className="pointer-events-none absolute inset-0 z-20">
          {annotations
            .filter(
              (a) =>
                a.type === "PIN" &&
                typeof a.posX === "number" &&
                typeof a.posY === "number"
            )
            .map((ann) => (
              <button
                key={ann.id}
                type="button"
                data-ann-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  setPendingHighlight(null);
                  setPendingPin(null);
                  setActiveAnnId(ann.id);
                  setEditingAnnContent(ann.content);
                }}
                style={{
                  left: `${(ann.posX ?? 0) * 100}%`,
                  top: `${(ann.posY ?? 0) * 100}%`,
                  backgroundColor: ann.color,
                }}
                title={ann.content}
                className={cn(
                  "pointer-events-auto absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-white shadow-md transition-transform hover:scale-110",
                  focusedAnnotationId === ann.id && "scale-125 ring-4 ring-[var(--primary)]/50"
                )}
              >
                <MapPin className="h-3.5 w-3.5" />
              </button>
            ))}

          {/* 正在放置的临时预览图钉 */}
          {pendingPin && (
            <span
              style={{
                left: `${pendingPin.posX * 100}%`,
                top: `${pendingPin.posY * 100}%`,
                backgroundColor: draftColor,
              }}
              className="absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 animate-pulse items-center justify-center rounded-full border-2 border-white text-white shadow-lg ring-4 ring-[var(--primary)]/35"
            >
              <MapPin className="h-3.5 w-3.5" />
            </span>
          )}
        </div>
      </div>

      <span className="text-[11px] text-[var(--muted-foreground)]">
        第 {pageNumber} 页
      </span>

      {/* 划词高亮悬浮快捷条（Portal 挂载，不遮挡选词手柄） */}
      {canPortal &&
        liveSelection &&
        !pendingHighlight &&
        !pendingPin &&
        !activeAnnotation &&
        createPortal(
          <div
            data-ann-interactive="true"
            className="fixed inset-x-3 bottom-20 z-[105] mx-auto flex max-w-md items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)]/95 px-3 py-2 shadow-2xl backdrop-blur-md sm:bottom-6"
          >
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 text-[10px] font-medium text-[var(--primary)]">
                <Highlighter className="h-3 w-3 shrink-0" />
                <span>已选中第 {pageNumber} 页文字</span>
              </p>
              <p className="truncate text-[11px] text-[var(--muted-foreground)]">
                “{liveSelection.selectedText}”
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {ANNOTATION_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  disabled={saving}
                  title={`使用${c.label}直接高亮`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleQuickHighlight(c.value)}
                  style={{ backgroundColor: c.value }}
                  className="h-5 w-5 rounded-full border border-white shadow-xs transition-transform hover:scale-110 active:scale-95"
                />
              ))}
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saving}
                onMouseDown={(e) => e.preventDefault()}
                onClick={openHighlightModalFromSelection}
                className="ml-1 h-7 px-2 text-[11px]"
              >
                写批注
              </Button>
              <button
                type="button"
                aria-label="取消选区"
                onMouseDown={(e) => e.preventDefault()}
                onClick={clearSelection}
                className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* 新建划词高亮批注弹窗（Portal 挂载，避免页面底部裁切） */}
      {canPortal &&
        pendingHighlight &&
        createPortal(
          <div
            data-ann-interactive="true"
            role="dialog"
            aria-modal="true"
            aria-label="保存划词高亮"
            onClick={() => setPendingHighlight(null)}
            className="fixed inset-0 z-[110] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
              className="w-full max-w-md rounded-t-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-2xl sm:rounded-2xl"
            >
              <div className="flex items-center justify-between pb-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <MessageSquarePlus className="h-4 w-4 text-[var(--primary)]" />
                  第 {pageNumber} 页划词高亮
                </span>
                <button
                  type="button"
                  onClick={() => setPendingHighlight(null)}
                  className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="line-clamp-3 rounded-lg bg-[var(--muted)] px-2.5 py-1.5 text-xs text-[var(--muted-foreground)]">
                “{pendingHighlight.selectedText}”
              </p>
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs text-[var(--muted-foreground)]">颜色</span>
                {ANNOTATION_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    onClick={() => setDraftColor(c.value)}
                    style={{ backgroundColor: c.value }}
                    className={cn(
                      "h-6 w-6 rounded-full border-2 transition-transform",
                      draftColor === c.value
                        ? "scale-110 border-[var(--foreground)]"
                        : "border-transparent"
                    )}
                  />
                ))}
              </div>
              <textarea
                rows={3}
                autoFocus
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                placeholder="可选：补充批注说明..."
                className="mt-3 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs outline-none focus:border-[var(--primary)]"
              />
              <div className="mt-3 flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setPendingHighlight(null)}
                >
                  取消
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={saving}
                  onClick={submitHighlight}
                  className="gap-1"
                >
                  <Check className="h-3.5 w-3.5" />
                  {saving ? "保存中..." : "保存高亮"}
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* 新建坐标图钉弹窗（Portal 挂载，解决低位置点击遮挡） */}
      {canPortal &&
        pendingPin &&
        createPortal(
          <div
            data-ann-interactive="true"
            role="dialog"
            aria-modal="true"
            aria-label="放置坐标图钉"
            onClick={() => setPendingPin(null)}
            className="fixed inset-0 z-[110] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
              className="w-full max-w-md rounded-t-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-2xl sm:rounded-2xl"
            >
              <div className="flex items-center justify-between pb-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <MapPin className="h-4 w-4 text-[var(--primary)]" />
                  第 {pageNumber} 页图钉便签
                </span>
                <button
                  type="button"
                  onClick={() => setPendingPin(null)}
                  className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--muted-foreground)]">颜色</span>
                {ANNOTATION_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    onClick={() => setDraftColor(c.value)}
                    style={{ backgroundColor: c.value }}
                    className={cn(
                      "h-6 w-6 rounded-full border-2 transition-transform",
                      draftColor === c.value
                        ? "scale-110 border-[var(--foreground)]"
                        : "border-transparent"
                    )}
                  />
                ))}
              </div>
              <textarea
                rows={3}
                autoFocus
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                placeholder="输入扫描件解题提示或重点说明..."
                className="mt-3 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs outline-none focus:border-[var(--primary)]"
              />
              <div className="mt-3 flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setPendingPin(null)}
                >
                  取消
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={saving || !draftContent.trim()}
                  onClick={submitPin}
                  className="gap-1"
                >
                  <Check className="h-3.5 w-3.5" />
                  {saving ? "保存中..." : "放置图钉"}
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* 查看/编辑已有批注弹窗（Portal 挂载，避免遮挡） */}
      {canPortal &&
        activeAnnotation &&
        createPortal(
          <div
            data-ann-interactive="true"
            role="dialog"
            aria-modal="true"
            aria-label="编辑批注"
            onClick={() => setActiveAnnId(null)}
            className="fixed inset-0 z-[110] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
              className="w-full max-w-md rounded-t-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-2xl sm:rounded-2xl"
            >
              <div className="flex items-center justify-between pb-2">
                <span className="text-sm font-semibold">
                  {activeAnnotation.type === "HIGHLIGHT" ? "划词高亮" : "坐标图钉"} · #P
                  {activeAnnotation.pageNumber}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveAnnId(null)}
                  className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {activeAnnotation.selectedText && (
                <p className="mb-3 line-clamp-3 rounded-lg bg-[var(--muted)] px-2.5 py-1.5 text-xs text-[var(--muted-foreground)]">
                  “{activeAnnotation.selectedText}”
                </p>
              )}

              <div className="mb-3 flex items-center gap-2">
                <span className="text-xs text-[var(--muted-foreground)]">颜色</span>
                {ANNOTATION_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    onClick={() =>
                      onUpdateAnnotation(activeAnnotation.id, { color: c.value })
                    }
                    style={{ backgroundColor: c.value }}
                    className={cn(
                      "h-5 w-5 rounded-full border-2",
                      activeAnnotation.color === c.value
                        ? "border-[var(--foreground)]"
                        : "border-transparent"
                    )}
                  />
                ))}
              </div>

              <textarea
                rows={3}
                value={editingAnnContent}
                onChange={(e) => setEditingAnnContent(e.target.value)}
                placeholder="补充批注内容..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs outline-none focus:border-[var(--primary)]"
              />
              <div className="mt-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteAnnotation(activeAnnotation.id);
                    setActiveAnnId(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  删除
                </button>
                <Button
                  type="button"
                  size="sm"
                  disabled={
                    activeAnnotation.type === "PIN" && !editingAnnContent.trim()
                  }
                  onClick={async () => {
                    await onUpdateAnnotation(activeAnnotation.id, {
                      content: editingAnnContent.trim(),
                    });
                    setActiveAnnId(null);
                  }}
                  className="gap-1"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  更新批注
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
});
