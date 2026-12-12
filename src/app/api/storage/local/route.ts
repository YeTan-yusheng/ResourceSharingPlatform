import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import {
  LocalStorageAdapter,
  verifyLocalStorageSignature,
} from "@/lib/storage/local";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const key = searchParams.get("key") || "";
  const rawExp = searchParams.get("exp") || "";
  const sig = searchParams.get("sig") || "";
  const filename = searchParams.get("filename") || undefined;

  const exp = Number.parseInt(rawExp, 10);
  const check = verifyLocalStorageSignature({ key, exp, filename, sig });
  if (!check.ok) {
    return NextResponse.json({ error: check.reason }, { status: 403 });
  }

  const adapter = new LocalStorageAdapter();
  try {
    const meta = await adapter.getObjectMeta(key);
    if (!meta) {
      return NextResponse.json({ error: "文件不存在" }, { status: 404 });
    }
    const buf = await adapter.getObject(key);
    const downloadName = filename || path.basename(key) || "resource.pdf";

    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Length": String(buf.length),
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "读取文件失败" }, { status: 404 });
  }
}
