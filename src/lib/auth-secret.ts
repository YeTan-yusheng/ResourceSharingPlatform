const INSECURE_SECRETS = new Set<string>([
  "replace-with-64-char-random-hex-secret",
  "dev-only-insecure-quthub-secret-change-me",
  "dev-local-storage-sign-secret",
]);

const DEV_FALLBACK_SECRET = "dev-only-insecure-quthub-secret-change-me";

export function getAuthSecret(): string {
  const secret = (process.env.AUTH_SECRET || "").trim();
  if (secret.length >= 32 && !INSECURE_SECRETS.has(secret)) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "生产环境必须配置至少 32 位随机 AUTH_SECRET（不可留空或使用 .env.example 占位值）"
    );
  }
  return DEV_FALLBACK_SECRET;
}
