/**
 * HMAC-SHA256 request signing shared by both directions (Convex -> n8n, n8n -> Convex).
 *
 *   x-lendloop-timestamp: <unix seconds>
 *   x-lendloop-signature: sha256=<hex HMAC of "<timestamp>.<raw body>">
 *
 * The timestamp is signed, so a captured request can only be replayed inside the skew
 * window; write-backs are idempotent on top of that.
 */

export const TIMESTAMP_HEADER = "x-lendloop-timestamp";
export const SIGNATURE_HEADER = "x-lendloop-signature";
export const MAX_CLOCK_SKEW_SECONDS = 300;

const SIGNATURE_PREFIX = "sha256=";
const encoder = new TextEncoder();

async function importKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> | undefined {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(hex)) return undefined;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export async function signPayload(args: {
  readonly secret: string;
  readonly timestamp: string;
  readonly body: string;
}): Promise<string> {
  const key = await importKey(args.secret);
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${args.timestamp}.${args.body}`),
  );
  return `${SIGNATURE_PREFIX}${toHex(mac)}`;
}

export type VerifyResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason: "missing_headers" | "stale_timestamp" | "bad_signature";
    };

export async function verifyPayload(args: {
  readonly secret: string;
  readonly timestamp: string | null;
  readonly signature: string | null;
  readonly body: string;
  readonly nowMs: number;
}): Promise<VerifyResult> {
  if (args.timestamp === null || args.signature === null) {
    return { ok: false, reason: "missing_headers" };
  }
  const sentAt = Number(args.timestamp);
  if (!Number.isInteger(sentAt) || Math.abs(args.nowMs / 1000 - sentAt) > MAX_CLOCK_SKEW_SECONDS) {
    return { ok: false, reason: "stale_timestamp" };
  }
  if (!args.signature.startsWith(SIGNATURE_PREFIX)) return { ok: false, reason: "bad_signature" };
  const mac = fromHex(args.signature.slice(SIGNATURE_PREFIX.length));
  if (mac === undefined) return { ok: false, reason: "bad_signature" };

  // subtle.verify compares in constant time.
  const key = await importKey(args.secret);
  const isValid = await crypto.subtle.verify(
    "HMAC",
    key,
    mac,
    encoder.encode(`${args.timestamp}.${args.body}`),
  );
  return isValid ? { ok: true } : { ok: false, reason: "bad_signature" };
}
