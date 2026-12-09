import { httpRouter } from "convex/server";
import { z } from "zod";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { requireEnv } from "./lib/env";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, verifyPayload } from "./lib/signature";
import { isIsoDate } from "./model/dates";

const MAX_BODY_BYTES = 64 * 1024;

type HttpCtx = Parameters<Parameters<typeof httpAction>[0]>[0];

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

/**
 * Wraps an n8n-facing endpoint: size limit, HMAC + timestamp check on the raw body, then
 * schema validation. Handlers only ever see verified, parsed input.
 */
function signedEndpoint<Schema extends z.ZodType>(
  schema: Schema,
  handle: (ctx: HttpCtx, input: z.infer<Schema>) => Promise<Response>,
) {
  return httpAction(async (ctx, request) => {
    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (declaredLength > MAX_BODY_BYTES) return json(413, { error: "payload_too_large" });
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return json(413, { error: "payload_too_large" });

    const verification = await verifyPayload({
      secret: requireEnv("LENDLOOP_WEBHOOK_SECRET"),
      timestamp: request.headers.get(TIMESTAMP_HEADER),
      signature: request.headers.get(SIGNATURE_HEADER),
      body: raw,
      nowMs: Date.now(),
    });
    if (!verification.ok) {
      console.warn(
        `Rejected n8n request to ${new URL(request.url).pathname}: ${verification.reason}`,
      );
      return json(401, { error: "invalid_signature" });
    }

    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return json(400, { error: "invalid_json" });
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success)
      return json(400, { error: "invalid_body", issues: z.treeifyError(parsed.error) });
    return handle(ctx, parsed.data);
  });
}

const isoDate = z.string().refine(isIsoDate, "Expected YYYY-MM-DD");

const http = httpRouter();

http.route({
  path: "/automation/overdue-loans",
  method: "POST",
  handler: signedEndpoint(z.object({ asOf: isoDate }), async (ctx, input) => {
    const loans = await ctx.runQuery(internal.automation.overdueLoans, { asOf: input.asOf });
    return json(200, { asOf: input.asOf, loans });
  }),
});

const convexId = z.string().regex(/^[a-z0-9]{10,64}$/);

http.route({
  path: "/automation/reminders",
  method: "POST",
  handler: signedEndpoint(
    z.object({
      loanId: convexId,
      reminderKey: z.string().max(200),
      status: z.enum(["sent", "failed"]),
      error: z.string().max(2000).optional(),
    }),
    async (ctx, input) => {
      const loanId = await ctx.runQuery(internal.automationIds.normalizeLoanId, {
        id: input.loanId,
      });
      if (loanId === null) return json(404, { error: "unknown_loan" });
      const outcome = await ctx.runMutation(internal.automation.recordReminder, {
        loanId,
        reminderKey: input.reminderKey,
        status: input.status,
        ...(input.error === undefined ? {} : { error: input.error }),
      });
      return json(outcome === "unknown_loan" ? 404 : 200, { outcome });
    },
  ),
});

http.route({
  path: "/automation/failures",
  method: "POST",
  handler: signedEndpoint(
    z.object({
      executionId: z.string().min(1).max(100),
      workflowName: z.string().min(1).max(200),
      nodeName: z.string().max(200).optional(),
      message: z.string().max(5000),
      executionUrl: z.url().max(500).optional(),
    }),
    async (ctx, input) => {
      const outcome = await ctx.runMutation(internal.automation.recordFailure, {
        executionId: input.executionId,
        workflowName: input.workflowName,
        message: input.message,
        ...(input.nodeName === undefined ? {} : { nodeName: input.nodeName }),
        ...(input.executionUrl === undefined ? {} : { executionUrl: input.executionUrl }),
      });
      return json(200, { outcome });
    },
  ),
});

export default http;
