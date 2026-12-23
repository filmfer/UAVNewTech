import crypto from "node:crypto";

/**
 * Cryptographic primitives for zero-leak subscriber storage:
 *  - Email blind index: HMAC-SHA256(SUBSCRIBER_HMAC_SECRET, normalizedEmail)
 *  - Email encryption at rest: AES-256-GCM with 12-byte random IV & auth tag
 *  - Unsubscribe links: HMAC-SHA256 signed opaque subscriber IDs (never raw emails)
 *  - Internal API auth: timing-safe Bearer token check
 */

const EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

function getRequiredSecret(name: string): string {
  const val = process.env[name]?.trim();
  if (!val || val.length < 16) {
    throw new Error(`Missing or weak security environment variable: ${name}`);
  }
  return val;
}

function getEncryptionKey(): Buffer {
  const raw = getRequiredSecret("SUBSCRIBER_ENCRYPTION_KEY");
  // Derive an exact 32-byte AES-256 key deterministically via SHA-256
  return crypto.createHash("sha256").update(raw, "utf8").digest();
}

function getHmacSecret(): string {
  return getRequiredSecret("SUBSCRIBER_HMAC_SECRET");
}

export function normalizeAndValidateEmail(input: unknown): string | null {
  if (typeof input !== "string") return null;
  // Reject header injection / control characters
  if (/[\r\n\0\t]/.test(input)) return null;
  const trimmed = input.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 254) return null;
  if (!EMAIL_REGEX.test(trimmed)) return null;
  const [local, domain] = trimmed.split("@");
  if (!local || local.length > 64 || !domain || !domain.includes(".")) return null;
  return trimmed;
}

export function hashEmail(normalizedEmail: string): string {
  return crypto
    .createHmac("sha256", getHmacSecret())
    .update(`email:${normalizedEmail}`, "utf8")
    .digest("hex");
}

export function hashIp(ip: string): string {
  const salt = process.env.SUBSCRIBER_HMAC_SECRET || "uavnewtech-rl-fallback";
  return crypto.createHmac("sha256", salt).update(`ip:${ip}`, "utf8").digest("hex");
}

export function encryptEmail(normalizedEmail: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(normalizedEmail, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return [
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decryptEmail(payload: string): string {
  const parts = payload.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted payload format");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, "base64url");
  const authTag = Buffer.from(tagB64, "base64url");
  const encrypted = Buffer.from(dataB64, "base64url");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}

export function signUnsubscribeToken(
  subscriberId: string,
  ttlSeconds?: number
): string {
  const exp = ttlSeconds ? Math.floor(Date.now() / 1000) + ttlSeconds : 0;
  const payload = Buffer.from(`${subscriberId}.${exp}`, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getHmacSecret())
    .update(`unsub:${payload}`, "utf8")
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(
  token: string
): { valid: true; subscriberId: string } | { valid: false; reason: string } {
  if (!token || typeof token !== "string") {
    return { valid: false, reason: "Missing token" };
  }
  const parts = token.trim().split(".");
  if (parts.length !== 2) {
    return { valid: false, reason: "Malformed token" };
  }
  const [payload, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getHmacSecret())
    .update(`unsub:${payload}`, "utf8")
    .digest("base64url");

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: "Invalid signature" };
  }

  const decoded = Buffer.from(payload, "base64url").toString("utf8");
  const [subscriberId, expStr] = decoded.split(".");
  if (!subscriberId) {
    return { valid: false, reason: "Invalid payload" };
  }

  const exp = Number(expStr || "0");
  if (exp > 0 && Math.floor(Date.now() / 1000) > exp) {
    return { valid: false, reason: "Token expired" };
  }

  return { valid: true, subscriberId };
}

export function verifyNewsletterApiSecret(authHeader: string | null): boolean {
  const expected = process.env.NEWSLETTER_API_SECRET?.trim();
  if (!expected || expected.length < 16 || !authHeader) return false;
  if (!authHeader.startsWith("Bearer ")) return false;
  const provided = authHeader.slice(7).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
