import { AliyunOssStorageAdapter } from "./aliyun-oss";
import { LocalStorageAdapter } from "./local";
import type { StorageAdapter } from "./types";

let cachedAdapter: StorageAdapter | null = null;

export function getStorageAdapter(): StorageAdapter {
  if (cachedAdapter) return cachedAdapter;
  const driver = (process.env.STORAGE_DRIVER || "local").toLowerCase();
  cachedAdapter =
    driver === "oss"
      ? new AliyunOssStorageAdapter()
      : new LocalStorageAdapter();
  return cachedAdapter;
}

export type { StorageAdapter, PutObjectOptions } from "./types";
