"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileWarning,
  Loader2,
} from "lucide-react";
import { MarkdownMath } from "@/components/markdown/markdown-math";

export function ReviewPdfPreview({
  resourceId,
  hasPreviewPdf,
  fileExt,
  onRegisterCaptureThumbnails,
}: {
  resourceId: string;
  hasPreviewPdf: boolean;
  fileExt?: string;
  onRegisterCaptureThumbnails?: (
    fn: (() => Promise<string[]>) | null
  ) => void;
}) {
  const isMarkdown = !hasPreviewPdf && fileExt === "md";
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [markdownText, setMarkdownText] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [loading, setLoading] = useState(hasPreviewPdf || isMarkdown);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPageNumber(1);
    setNumPages(0);
    setPdfDoc(null);
    setMarkdownText(null);
    pdfDocRef.current = null;

    if (isMarkdown) {
      let cancelled = false;
      setLoading(true);
      setError(null);
      fetch(`/api/resources/${resourceId}/preview`, { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok) throw new Error("fetch failed");
          return res.text();
        })
        .then((text) => {
          if (!cancelled) setMarkdownText(text);
        })
        .catch(() => {
          if (!cancelled) {
            setError("Markdown 原文加载失败，可点击右上角全屏预览或直接人工审核。");
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }

    if (!hasPreviewPdf) {
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    let loaded: PDFDocumentProxy | null = null;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
        const task = pdfjsLib.getDocument({
          url: `/api/resources/${resourceId}/preview`,
          cMapUrl: "/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdfjs/standard_fonts/",
          disableAutoFetch: true,
          disableStream: false,
        });
        const doc = await task.promise;
        if (cancelled) {
          setTimeout(() => doc.destroy().catch(() => null), 0);
          return;
        }
        loaded = doc;
        pdfDocRef.current = doc;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      } catch {
        if (!cancelled) {
          setError("预览 PDF 加载失败，可点击右上角全屏阅读或直接人工审核。");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
      const toDestroy = loaded;
      setTimeout(() => {
        toDestroy?.destroy().catch(() => null);
      }, 0);
    };
  }, [resourceId, hasPreviewPdf, isMarkdown]);

  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    let renderTask: RenderTask | null = null;

    async function renderCurrent() {
      try {
        const page = await pdfDoc!.getPage(pageNumber);
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const baseVp = page.getViewport({ scale: 1 });
        const targetW = Math.min(540, canvas.parentElement?.clientWidth || 440);
        const scale = targetW / baseVp.width;
        const viewport = page.getViewport({ scale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (name !== "RenderingCancelledException") {
          console.error("[ReviewPdfPreview] 渲染失败:", err);
        }
      }
    }

    void renderCurrent();
    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // ignore
      }
    };
  }, [pdfDoc, pageNumber]);

  const captureThumbnails = useCallback(async (): Promise<string[]> => {
    const doc = pdfDocRef.current;
    if (!doc) return [];
    const count = Math.min(2, doc.numPages);
    const images: string[] = [];

    for (let i = 1; i <= count; i += 1) {
      const page = await doc.getPage(i);
      const baseVp = page.getViewport({ scale: 1 });
      const scale = 720 / baseVp.width;
      const viewport = page.getViewport({ scale });
      const offscreen = document.createElement("canvas");
      offscreen.width = Math.floor(viewport.width);
      offscreen.height = Math.floor(viewport.height);
      const ctx = offscreen.getContext("2d");
      if (!ctx) continue;
      await page.render({ canvasContext: ctx, viewport }).promise;
      images.push(offscreen.toDataURL("image/jpeg", 0.72));
    }
    return images;
  }, []);

  useEffect(() => {
    if (!onRegisterCaptureThumbnails) return;
    onRegisterCaptureThumbnails(pdfDoc ? captureThumbnails : null);
    return () => onRegisterCaptureThumbnails(null);
  }, [pdfDoc, captureThumbnails, onRegisterCaptureThumbnails]);

  if (isMarkdown) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--muted)]/40 px-2.5 py-1.5 text-xs">
          <span>Markdown 原文审阅</span>
          <Link
            href={`/resources/${resourceId}/read`}
            target="_blank"
            className="inline-flex items-center gap-1 font-medium text-[var(--primary)] hover:underline"
          >
            <ExternalLink className="h-3 w-3" />
            全屏预览
          </Link>
        </div>

        <div className="max-h-[420px] min-h-72 overflow-auto rounded-xl border border-[var(--border)] bg-[var(--background)] p-3">
          {loading ? (
            <div className="flex h-64 flex-col items-center justify-center gap-2 text-xs text-[var(--muted-foreground)]">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--primary)]" />
              <span>正在加载 Markdown 内容...</span>
            </div>
          ) : error ? (
            <p className="px-4 py-12 text-center text-xs text-red-600">{error}</p>
          ) : (
            <MarkdownMath content={markdownText ?? ""} className="text-xs" />
          )}
        </div>
      </div>
    );
  }

  if (!hasPreviewPdf) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--muted)]/40 p-4 text-center text-xs text-[var(--muted-foreground)]">
        <FileWarning className="h-6 w-6 text-amber-500" />
        <p>该资料暂未生成预览 PDF（可能为待转换 Office 文档）</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--muted)]/40 px-2.5 py-1.5 text-xs">
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={pageNumber <= 1}
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            className="rounded p-1 hover:bg-[var(--muted)] disabled:opacity-35"
            aria-label="上一页"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span>
            第 {pageNumber} / {numPages || "-"} 页
          </span>
          <button
            type="button"
            disabled={numPages > 0 && pageNumber >= numPages}
            onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
            className="rounded p-1 hover:bg-[var(--muted)] disabled:opacity-35"
            aria-label="下一页"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <Link
          href={`/resources/${resourceId}/read`}
          target="_blank"
          className="inline-flex items-center gap-1 font-medium text-[var(--primary)] hover:underline"
        >
          <ExternalLink className="h-3 w-3" />
          全屏预览
        </Link>
      </div>

      <div className="flex min-h-72 items-center justify-center overflow-auto rounded-xl border border-[var(--border)] bg-[var(--muted)]/30 p-2">
        {loading ? (
          <div className="flex flex-col items-center gap-2 text-xs text-[var(--muted-foreground)]">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--primary)]" />
            <span>正在加载待审预览页...</span>
          </div>
        ) : error ? (
          <p className="px-4 text-center text-xs text-red-600">{error}</p>
        ) : (
          <canvas
            ref={canvasRef}
            className="rounded border border-[var(--border)] bg-white shadow-xs"
          />
        )}
      </div>
    </div>
  );
}
