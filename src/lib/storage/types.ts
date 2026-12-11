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
  exists(key: string): Promise<boolean>;
  deleteObject(key: string): Promise<void>;
  getSignedDownloadUrl(
    key: string,
    expiresInSeconds: number,
    downloadFileName?: string
  ): Promise<string>;
}
