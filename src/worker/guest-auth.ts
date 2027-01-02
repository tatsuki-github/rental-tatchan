export const GUEST_COOKIE_NAME = "rt_guest";
export const MIN_SESSION_SECRET_LENGTH = 24;

// Exactly 32 unambiguous characters (power of 2 => zero modulo bias with & 31).
const SYNC_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const SYNC_CODE_BODY_LENGTH = 16;
const SYNC_PREFIX = "RTCH";
const SYNC_NORMALIZED_RE = /^RTCH([ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{16})$/;

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlDecode(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const padded = value
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(value.length / 4) * 4, "=");
    const binary = atob(padded);
    const buffer = new ArrayBuffer(binary.length);
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export function isValidSessionSecret(
  secret: string | undefined,
): secret is string {
  return (
    typeof secret === "string" &&
    secret.trim().length >= MIN_SESSION_SECRET_LENGTH
  );
}

export function generateGuestToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

export async function signGuestToken(
  token: string,
  secret: string,
): Promise<string> {
  const key = await importHmacKey(secret);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(token),
  );
  return `${token}.${base64UrlEncode(new Uint8Array(signature))}`;
}

export async function verifySignedGuestToken(
  cookieValue: string | undefined,
  secret: string,
): Promise<string | null> {
  if (!cookieValue) {
    return null;
  }
  const parts = cookieValue.split(".");
  if (parts.length !== 2) {
    return null;
  }
  const [token, sigB64] = parts;
  if (!token || !sigB64 || token.length < 16) {
    return null;
  }
  const sigBytes = base64UrlDecode(sigB64);
  if (!sigBytes) {
    return null;
  }
  const key = await importHmacKey(secret);
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    sigBytes,
    new TextEncoder().encode(token),
  );
  return valid ? token : null;
}

export async function hashGuestToken(token: string): Promise<string> {
  return sha256Hex(`rt-guest-v1:${token}`);
}

export function parseCookieHeader(
  header: string | null,
  name: string,
): string | undefined {
  if (!header) {
    return undefined;
  }
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const key = trimmed.slice(0, eqIndex).trim();
    if (key === name) {
      try {
        return decodeURIComponent(trimmed.slice(eqIndex + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export function buildGuestCookieHeader(
  signedValue: string,
  isSecure: boolean,
): string {
  const attrs = [
    `${GUEST_COOKIE_NAME}=${encodeURIComponent(signedValue)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${60 * 60 * 24 * 180}`,
  ];
  if (isSecure) {
    attrs.push("Secure");
  }
  return attrs.join("; ");
}

function formatSyncBody(body: string): string {
  return `${SYNC_PREFIX}-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12, 16)}`;
}

export function generateSyncCode(): string {
  const bytes = new Uint8Array(SYNC_CODE_BODY_LENGTH);
  crypto.getRandomValues(bytes);
  let body = "";
  for (const byte of bytes) {
    body += SYNC_ALPHABET[byte & 31];
  }
  return formatSyncBody(body);
}

export function normalizeSyncCode(raw: string): string | null {
  const compact = raw
    .trim()
    .toUpperCase()
    .replace(/[\s\-_]+/g, "");
  const match = SYNC_NORMALIZED_RE.exec(compact);
  if (!match?.[1]) {
    return null;
  }
  return formatSyncBody(match[1]);
}

export async function hashSyncCode(normalizedCode: string): Promise<string> {
  return sha256Hex(`rt-sync-v1:${normalizedCode}`);
}

export async function hashTicketCode(normalizedCode: string): Promise<string> {
  return sha256Hex(`rt-ticket-v1:${normalizedCode}`);
}

export async function hashIdempotencyKey(key: string): Promise<string> {
  return sha256Hex(`rt-idemp-v1:${key.toLowerCase()}`);
}

export async function hashRateLimitIdentifier(raw: string): Promise<string> {
  return sha256Hex(`rt-rl-v1:${raw}`);
}

/**
 * Constant-time string comparison via fixed-length SHA-256 digests (avoids length leakage).
 */
export async function timingSafeEqualStrings(
  a: string,
  b: string,
): Promise<boolean> {
  const enc = new TextEncoder();
  const [digestA, digestB] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const bytesA = new Uint8Array(digestA);
  const bytesB = new Uint8Array(digestB);
  let diff = 0;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0);
  }
  return diff === 0;
}
