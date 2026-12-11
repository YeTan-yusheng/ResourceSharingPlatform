import { createHmac } from "node:crypto";
import { access, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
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
