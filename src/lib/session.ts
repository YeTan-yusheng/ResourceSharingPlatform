export type SessionRole = "USER" | "ADMIN" | "SUPER_ADMIN";

export interface SessionPayload {
  userId: string;
  email: string;
  role: SessionRole;
  exp: number;
}

export const SESSION_COOKIE_NAME = "quthub_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function getSecretKeyBytes(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET || "dev-only-insecure-quthub-secret-change-me";
  return new TextEncoder().encode(secret);
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + "=".repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importHmacKey() {
  const keyBytes = getSecretKeyBytes();
  const keyBuffer = keyBytes.buffer.slice(
    keyBytes.byteOffset,
    keyBytes.byteOffset + keyBytes.byteLength
  ) as ArrayBuffer;
  return crypto.subtle.importKey(
    "raw",
    keyBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signSession(
  input: Omit<SessionPayload, "exp">,
  ttlSeconds = SESSION_MAX_AGE_SECONDS
): Promise<string> {
  const payload: SessionPayload = {
    ...input,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
  const payloadB64 = toBase64Url(payloadBytes);

  const key = await importHmacKey();
  const data = new TextEncoder().encode(payloadB64);
  const sigBuf = await crypto.subtle.sign("HMAC", key, data);
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));

  return `${payloadB64}.${sigB64}`;
}

export async function verifySession(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0) return null;

  const payloadB64 = token.slice(0, dotIndex);
  const sigB64 = token.slice(dotIndex + 1);
  if (!payloadB64 || !sigB64) return null;

  const sigBytes = fromBase64Url(sigB64);
  if (!sigBytes) return null;

  try {
    const key = await importHmacKey();
    const data = new TextEncoder().encode(payloadB64);
    const sigBuffer = sigBytes.buffer.slice(
      sigBytes.byteOffset,
      sigBytes.byteOffset + sigBytes.byteLength
    ) as ArrayBuffer;
    const valid = await crypto.subtle.verify("HMAC", key, sigBuffer, data);
    if (!valid) return null;

    const payloadBytes = fromBase64Url(payloadB64);
    if (!payloadBytes) return null;
    const parsed = JSON.parse(
      new TextDecoder().decode(payloadBytes)
    ) as SessionPayload;

    if (
      !parsed ||
      typeof parsed.userId !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    if (
      parsed.role !== "USER" &&
      parsed.role !== "ADMIN" &&
      parsed.role !== "SUPER_ADMIN"
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}
