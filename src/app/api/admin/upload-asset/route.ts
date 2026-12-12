import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { getStorageAdapter } from "@/lib/storage";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function detectImageType(buf: Buffer): { ext: string; mime: string } | null {
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { ext: "png", mime: "image/png" };
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "请选择图片文件" }, { status: 400 });
  }

  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "图片大小需在 1B ~ 5MB 之间" },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageType(buffer);
  if (!detected) {
    return NextResponse.json(
      { error: "仅支持 PNG / JPG / WEBP 图片" },
      { status: 400 }
    );
  }

  const fileName = `${randomUUID()}.${detected.ext}`;
  const storageKey = `public-assets/donation/${fileName}`;
  const storage = getStorageAdapter();
  await storage.putObject(storageKey, buffer, { contentType: detected.mime });

  return NextResponse.json({
    url: `/api/public-assets/donation/${fileName}`,
  });
}
