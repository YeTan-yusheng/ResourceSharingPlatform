import OSS from "ali-oss";
import type { PutObjectOptions, StorageAdapter } from "./types";

export class AliyunOssStorageAdapter implements StorageAdapter {
  readonly driver = "oss" as const;
  private client: OSS | null = null;

  private getClient(): OSS {
    if (this.client) return this.client;

    const region = process.env.ALIYUN_OSS_REGION;
    const bucket = process.env.ALIYUN_OSS_BUCKET;
    const accessKeyId = process.env.ALIYUN_OSS_ACCESS_KEY_ID;
    const accessKeySecret = process.env.ALIYUN_OSS_ACCESS_KEY_SECRET;
    const endpoint = process.env.ALIYUN_OSS_ENDPOINT || undefined;

    if (!region || !bucket || !accessKeyId || !accessKeySecret) {
      throw new Error("阿里云 OSS 环境变量未配置完整");
    }

    this.client = new OSS({
      region,
      bucket,
      accessKeyId,
      accessKeySecret,
      endpoint,
      secure: true,
    });
    return this.client;
  }

  async putObject(
    key: string,
    data: Buffer,
    options?: PutObjectOptions
  ): Promise<void> {
    const client = this.getClient();
    await client.put(key, data, {
      headers: options?.contentType
        ? { "Content-Type": options.contentType }
        : undefined,
    });
  }

  async getObject(key: string): Promise<Buffer> {
    const client = this.getClient();
    const res = await client.get(key);
    if (Buffer.isBuffer(res.content)) {
      return res.content;
    }
    return Buffer.from(res.content);
  }

  async getObjectMeta(key: string): Promise<{ size: number } | null> {
    const client = this.getClient();
    try {
      const res = await client.head(key);
      const headers = res.res.headers as Record<string, string | undefined>;
      const rawLen = headers["content-length"];
      const size = rawLen ? Number(rawLen) : 0;
      if (!Number.isFinite(size) || size < 0) return null;
      return { size };
    } catch (err) {
      if ((err as { status?: number }).status === 404) {
        return null;
      }
      throw err;
    }
  }

  async getObjectRange(key: string, start: number, end: number): Promise<Buffer> {
    const client = this.getClient();
    const res = await client.get(key, {
      headers: {
        Range: `bytes=${start}-${end}`,
      },
    });
    if (Buffer.isBuffer(res.content)) {
      return res.content;
    }
    return Buffer.from(res.content);
  }

  async exists(key: string): Promise<boolean> {
    const client = this.getClient();
    try {
      await client.head(key);
      return true;
    } catch (err) {
      if ((err as { status?: number }).status === 404) {
        return false;
      }
      throw err;
    }
  }

  async deleteObject(key: string): Promise<void> {
    const client = this.getClient();
    await client.delete(key);
  }

  async getSignedDownloadUrl(
    key: string,
    expiresInSeconds: number,
    downloadFileName?: string
  ): Promise<string> {
    const client = this.getClient();
    const response: Record<string, string> = {};
    if (downloadFileName) {
      const encoded = encodeURIComponent(downloadFileName);
      response["content-disposition"] =
        `attachment; filename*=UTF-8''${encoded}`;
    }
    return client.signatureUrl(key, {
      expires: expiresInSeconds,
      response: Object.keys(response).length > 0 ? response : undefined,
    });
  }
}
