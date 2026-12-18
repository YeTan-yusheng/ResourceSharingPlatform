import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import { getAuthSecret } from "../src/lib/auth-secret";
import { getTodayDateString } from "../src/lib/auth";
import {
  isJpegMagic,
  isPngMagic,
  isWebpMagic,
  validateMarkdownBuffer,
  validatePdfBuffer,
} from "../src/lib/file-check";
import { checkRateLimit } from "../src/lib/rate-limit";
import { canAccessResource } from "../src/lib/resource-access";
import { signSession, verifySession } from "../src/lib/session";
import {
  signLocalStorageParams,
  verifyLocalStorageSignature,
} from "../src/lib/storage/local";

test("getAuthSecret rejects weak or placeholder secrets in production", () => {
  const env = process.env as Record<string, string | undefined>;
  const prevEnv = env.NODE_ENV;
  const prevSecret = env.AUTH_SECRET;
  try {
    env.NODE_ENV = "production";
    for (const bad of [
      "",
      "too-short",
      "replace-with-64-char-random-hex-secret",
      "dev-only-insecure-quthub-secret-change-me",
    ]) {
      env.AUTH_SECRET = bad;
      assert.throws(() => getAuthSecret(), /AUTH_SECRET/);
    }
    env.AUTH_SECRET = "s".repeat(32);
    assert.equal(getAuthSecret(), "s".repeat(32));
  } finally {
    env.NODE_ENV = prevEnv;
    env.AUTH_SECRET = prevSecret;
  }
});

test("session sign & verify rejects tampered or expired tokens", async () => {
  const token = await signSession(
    { userId: "u1", email: "u1@qut.edu.cn", role: "USER" },
    60
  );
  const parsed = await verifySession(token);
  assert.equal(parsed?.userId, "u1");
  assert.equal(parsed?.role, "USER");

  const tampered = `${token.slice(0, -1)}X`;
  assert.equal(await verifySession(tampered), null);

  const expired = await signSession(
    { userId: "u1", email: "u1@qut.edu.cn", role: "USER" },
    -10
  );
  assert.equal(await verifySession(expired), null);
});

test("local storage presigned URL rejects tampering and expiry", () => {
  const exp = Math.floor(Date.now() / 1000) + 300;
  const sig = signLocalStorageParams({
    key: "uploads/2026/a.pdf",
    exp,
    filename: "exam.pdf",
  });

  assert.deepEqual(
    verifyLocalStorageSignature({
      key: "uploads/2026/a.pdf",
      exp,
      filename: "exam.pdf",
      sig,
    }),
    { ok: true }
  );
  assert.equal(
    verifyLocalStorageSignature({
      key: "uploads/2026/a.pdf",
      exp,
      filename: "evil.pdf",
      sig,
    }).ok,
    false
  );
  assert.equal(
    verifyLocalStorageSignature({
      key: "uploads/2026/a.pdf",
      exp: Math.floor(Date.now() / 1000) - 5,
      filename: "exam.pdf",
      sig,
    }).ok,
    false
  );
});

test("file-check validates Markdown, image magic bytes, and PDF", async () => {
  const okMd = validateMarkdownBuffer(Buffer.from("# 复习笔记\n$x^2$", "utf8"));
  assert.equal(okMd.ok, true);

  assert.equal(validateMarkdownBuffer(Buffer.from("   \n\t")).ok, false);
  assert.equal(
    validateMarkdownBuffer(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])).ok,
    false
  );

  assert.equal(isPngMagic(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), true);
  assert.equal(isJpegMagic(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), true);
  assert.equal(isWebpMagic(Buffer.from("RIFF1234WEBP")), true);
  assert.equal(isWebpMagic(Buffer.from("RIFF1234JPEG")), false);

  const doc = await PDFDocument.create();
  doc.addPage([200, 200]);
  const pdfBuf = Buffer.from(await doc.save());
  const pdfOk = await validatePdfBuffer(pdfBuf);
  assert.deepEqual(pdfOk, { ok: true, pageCount: 1 });
  assert.equal((await validatePdfBuffer(Buffer.from("not a pdf"))).ok, false);
});

test("getTodayDateString uses Asia/Shanghai midnight boundary", () => {
  assert.equal(getTodayDateString(new Date("2026-12-16T15:59:59Z")), "2026-12-16");
  assert.equal(getTodayDateString(new Date("2026-12-16T16:00:01Z")), "2026-12-17");
});

test("checkRateLimit blocks after limit within window", () => {
  const key = `test-rl-${Date.now()}`;
  assert.equal(checkRateLimit(key, { limit: 2, windowMs: 60_000 }).allowed, true);
  assert.equal(checkRateLimit(key, { limit: 2, windowMs: 60_000 }).allowed, true);
  const blocked = checkRateLimit(key, { limit: 2, windowMs: 60_000 });
  assert.equal(blocked.allowed, false);
  if (!blocked.allowed) {
    assert.ok(blocked.retryAfterSec >= 1);
  }
});

test("canAccessResource enforces TAKEDOWN and pending isolation", () => {
  const uploader = { id: "u1", role: "USER" as const };
  const other = { id: "u2", role: "USER" as const };
  const admin = { id: "a1", role: "ADMIN" as const };

  assert.equal(canAccessResource({ status: "PUBLISHED", uploaderId: "u1" }, null), true);
  assert.equal(canAccessResource({ status: "PENDING", uploaderId: "u1" }, other), false);
  assert.equal(canAccessResource({ status: "PENDING", uploaderId: "u1" }, uploader), true);
  assert.equal(canAccessResource({ status: "TAKEDOWN", uploaderId: "u1" }, uploader), false);
  assert.equal(canAccessResource({ status: "TAKEDOWN", uploaderId: "u1" }, admin), true);
});
