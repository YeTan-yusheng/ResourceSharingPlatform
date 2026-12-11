import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessResource } from "@/lib/resource-access";
import { getStorageAdapter } from "@/lib/storage";

function buildPreviewHeaders(
  resource: {
    status: string;
    originalFileName: string;
    title: string;
  },
  extra?: Record<string, string>
): Headers {
  const baseName = resource.originalFileName.replace(/\.[^.]+$/, "") || resource.title;
  const pdfFileName = `${baseName}.pdf`;
  const headers = new Headers({
    "Content-Type": "application/pdf",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(pdfFileName)}`,
    "Cache-Control":
      resource.status === "PUBLISHED" ? "private, max-age=300" : "no-store",
  });
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      headers.set(k, v);
    }
  }
  return headers;
}

function parseRangeHeader(
  rangeHeader: string,
  totalSize: number
): { start: number; end: number } | "invalid" {
  if (totalSize <= 0) return "invalid";
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!match) return "invalid";

  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return "invalid";

  if (!rawStart && rawEnd) {
    const suffix = Number.parseInt(rawEnd, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return "invalid";
    const start = Math.max(0, totalSize - suffix);
    return { start, end: totalSize - 1 };
  }

  const start = Number.parseInt(rawStart, 10);
  if (!Number.isFinite(start) || start < 0 || start >= totalSize) {
    return "invalid";
  }

  if (!rawEnd) {
    return { start, end: totalSize - 1 };
  }

  const end = Number.parseInt(rawEnd, 10);
  if (!Number.isFinite(end) || end < start) {
    return "invalid";
  }

  return { start, end: Math.min(end, totalSize - 1) };
}

async function resolvePreviewContext(id: string) {
  const user = await getCurrentUser();
  const resource = await prisma.resource.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      uploaderId: true,
      previewPdfKey: true,
      originalFileName: true,
      title: true,
    },
  });

  if (!resource || !canAccessResource(resource, user) || !resource.previewPdfKey) {
    return null;
  }

  const storage = getStorageAdapter();
  const meta = await storage.getObjectMeta(resource.previewPdfKey);
  if (!meta) {
    return null;
  }

  return { resource, storage, size: meta.size, key: resource.previewPdfKey };
}

export async function HEAD(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "缺少资料 ID" }, { status: 400 });
  }

  const ctx = await resolvePreviewContext(id);
  if (!ctx) {
    return NextResponse.json({ error: "预览文件不存在或无权访问" }, { status: 404 });
  }

  const headers = buildPreviewHeaders(ctx.resource, {
    "Content-Length": String(ctx.size),
  });
  return new NextResponse(null, { status: 200, headers });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "缺少资料 ID" }, { status: 400 });
  }

  const ctx = await resolvePreviewContext(id);
  if (!ctx) {
    return NextResponse.json({ error: "预览文件不存在或无权访问" }, { status: 404 });
  }

  const rangeHeader = request.headers.get("range");
  if (!rangeHeader) {
    const fullBuffer = await ctx.storage.getObject(ctx.key);
    const headers = buildPreviewHeaders(ctx.resource, {
      "Content-Length": String(fullBuffer.length),
    });
    return new NextResponse(new Uint8Array(fullBuffer), {
      status: 200,
      headers,
    });
  }

  const parsed = parseRangeHeader(rangeHeader, ctx.size);
  if (parsed === "invalid") {
    const headers = buildPreviewHeaders(ctx.resource, {
      "Content-Range": `bytes */${ctx.size}`,
    });
    return new NextResponse(null, { status: 416, headers });
  }

  const chunk = await ctx.storage.getObjectRange(ctx.key, parsed.start, parsed.end);
  const actualEnd = parsed.start + chunk.length - 1;
  const headers = buildPreviewHeaders(ctx.resource, {
    "Content-Range": `bytes ${parsed.start}-${actualEnd}/${ctx.size}`,
    "Content-Length": String(chunk.length),
  });

  return new NextResponse(new Uint8Array(chunk), {
    status: 206,
    headers,
  });
}
