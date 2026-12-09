import { describe, expect, it } from "vitest";
import { signPayload, verifyPayload } from "./signature";

const secret = "test-secret";
const body = JSON.stringify({ asOf: "2026-12-09" });
const nowMs = 1_765_000_000_000;
const timestamp = String(nowMs / 1000);

describe("request signatures", () => {
  it("verifies a payload signed with the shared secret", async () => {
    const signature = await signPayload({ secret, timestamp, body });
    expect(await verifyPayload({ secret, timestamp, signature, body, nowMs })).toEqual({
      ok: true,
    });
  });

  it("rejects a tampered body", async () => {
    const signature = await signPayload({ secret, timestamp, body });
    const result = await verifyPayload({ secret, timestamp, signature, body: `${body} `, nowMs });
    expect(result).toEqual({ ok: false, reason: "bad_signature" });
  });

  it("rejects the wrong secret", async () => {
    const signature = await signPayload({ secret: "other", timestamp, body });
    expect(await verifyPayload({ secret, timestamp, signature, body, nowMs })).toEqual({
      ok: false,
      reason: "bad_signature",
    });
  });

  it("rejects a replay outside the 5 minute window", async () => {
    const signature = await signPayload({ secret, timestamp, body });
    const later = nowMs + 6 * 60 * 1000;
    expect(await verifyPayload({ secret, timestamp, signature, body, nowMs: later })).toEqual({
      ok: false,
      reason: "stale_timestamp",
    });
  });

  it("rejects missing headers and malformed signatures", async () => {
    expect(await verifyPayload({ secret, timestamp: null, signature: null, body, nowMs })).toEqual({
      ok: false,
      reason: "missing_headers",
    });
    expect(await verifyPayload({ secret, timestamp, signature: "sha256=zz", body, nowMs })).toEqual(
      {
        ok: false,
        reason: "bad_signature",
      },
    );
  });
});
