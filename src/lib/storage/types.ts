export interface PutObjectOptions {
  contentType?: string;
}

export interface StorageAdapter {
  readonly driver: "local" | "oss";
  putObject(
    key: string,
    data: Buffer,
    options?: PutObjectOptions
  ): Promise<void>;
  getObject(key: string): Promise<Buffer>;
  getObjectMeta(key: string): Promise<{ size: number } | null>;
  getObjectRange(key: string, start: number, end: number): Promise<Buffer>;
  exists(key: string): Promise<boolean>;
  deleteObject(key: string): Promise<void>;
  getSignedDownloadUrl(
    key: string,
    expiresInSeconds: number,
    downloadFileName?: string
  ): Promise<string>;
}
