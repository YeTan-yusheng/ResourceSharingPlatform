import { createHmac, timingSafeEqual } from "node:crypto";
import { access, mkdir, open, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StorageAdapter } from "./types";

function getLocalStorageSignSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 8) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("生产环境必须配置 AUTH_SECRET 环境变量");
  }
  return "dev-local-storage-sign-secret";
}

export function signLocalStorageParams(params: {
  key: string;
  exp: number;
  filename?: string;
}): string {
  const secret = getLocalStorageSignSecret();
  const payload = `${params.key}\n${params.exp}\n${params.filename || ""}`;
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export function verifyLocalStorageSignature(params: {
  key: string;
  exp: number;
  filename?: string;
  sig: string;
}): { ok: true } | { ok: false; reason: string } {
  if (!params.key || !params.sig || !Number.isFinite(params.exp)) {
    return { ok: false, reason: "下载签名参数不完整" };
  }
  if (Math.floor(Date.now() / 1000) > params.exp) {
    return { ok: false, reason: "下载链接已过期，请重新获取" };
  }
  if (!/^[a-f0-9]{64}$/i.test(params.sig)) {
    return { ok: false, reason: "下载签名格式无效" };
  }

  const expected = signLocalStorageParams({
    key: params.key,
    exp: params.exp,
    filename: params.filename,
  });

  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(params.sig, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, reason: "下载签名校验失败" };
  }
  return { ok: true };
}

export class LocalStorageAdapter implements StorageAdapter {
  readonly driver = "local" as const;
  private readonly baseDir: string;

  constructor(baseDir?: string) {
    this.baseDir = path.resolve(
      baseDir || process.env.LOCAL_STORAGE_DIR || "./storage"
    );
  }

  private resolveSafePath(key: string): string {
    const cleaned = key.replace(/\\/g, "/").replace(/^\/+/, "");
    const resolved = path.resolve(this.baseDir, cleaned);
    const baseWithSep = this.baseDir.endsWith(path.sep)
      ? this.baseDir
      : `${this.baseDir}${path.sep}`;
    if (resolved !== this.baseDir && !resolved.startsWith(baseWithSep)) {
      throw new Error("非法的存储路径");
    }
    return resolved;
  }

  async putObject(key: string, data: Buffer): Promise<void> {
    const filePath = this.resolveSafePath(key);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, data);
  }

  async getObject(key: string): Promise<Buffer> {
    const filePath = this.resolveSafePath(key);
    return readFile(filePath);
  }

  async getObjectMeta(key: string): Promise<{ size: number } | null> {
    try {
      const filePath = this.resolveSafePath(key);
      const info = await stat(filePath);
      if (!info.isFile()) return null;
      return { size: info.size };
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        return null;
      }
      throw err;
    }
  }

  async getObjectRange(key: string, start: number, end: number): Promise<Buffer> {
    const filePath = this.resolveSafePath(key);
    const length = Math.max(0, end - start + 1);
    if (length === 0) return Buffer.alloc(0);

    const handle = await open(filePath, "r");
    try {
      const buf = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buf, 0, length, start);
      return bytesRead === length ? buf : buf.subarray(0, bytesRead);
    } finally {
      await handle.close();
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const filePath = this.resolveSafePath(key);
      await access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  async deleteObject(key: string): Promise<void> {
    try {
      const filePath = this.resolveSafePath(key);
      await unlink(filePath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
        throw err;
      }
    }
  }

  async getSignedDownloadUrl(
    key: string,
    expiresInSeconds: number,
    downloadFileName?: string
  ): Promise<string> {
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const sig = signLocalStorageParams({
      key,
      exp,
      filename: downloadFileName,
    });
    const params = new URLSearchParams({
      key,
      exp: String(exp),
      sig,
    });
    if (downloadFileName) {
      params.set("filename", downloadFileName);
    }
    return `/api/storage/local?${params.toString()}`;
  }
}
