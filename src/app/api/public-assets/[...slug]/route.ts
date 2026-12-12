import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getStorageAdapter } from "@/lib/storage";

const MIME_MAP: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await context.params;
  if (!Array.isArray(slug) || slug.length !== 2 || slug[0] !== "donation") {
    return NextResponse.json({ error: "资源不存在" }, { status: 404 });
  }

  const fileName = slug[1];
  if (!/^[a-zA-Z0-9._-]+$/.test(fileName)) {
    return NextResponse.json({ error: "非法文件名" }, { status: 400 });
  }

  const ext = path.extname(fileName).toLowerCase();
  const contentType = MIME_MAP[ext];
  if (!contentType) {
    return NextResponse.json({ error: "不支持的图片格式" }, { status: 404 });
  }

  const key = `public-assets/donation/${fileName}`;
  const storage = getStorageAdapter();
  try {
    const exists = await storage.exists(key);
    if (!exists) {
      return NextResponse.json({ error: "图片不存在" }, { status: 404 });
    }
    const buf = await storage.getObject(key);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buf.length),
        "Cache-Control": "public, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "读取图片失败" }, { status: 404 });
  }
}
