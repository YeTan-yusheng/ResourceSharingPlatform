import { createHmac } from "node:crypto";
import { access, mkdir, open, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StorageAdapter } from "./types";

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
    const secret = process.env.AUTH_SECRET || "dev-local-storage-sign-secret";
    const sig = createHmac("sha256", secret)
      .update(`${key}:${exp}`)
      .digest("hex");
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
