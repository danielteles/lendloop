/**
 * Integration with n8n. Internal functions only: they are reachable from the scheduler and
 * from the signed HTTP routes in ./http.ts, never from the browser.
 */
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { readEnv, requireEnv } from "./lib/env";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, signPayload } from "./lib/signature";
import { daysBetween } from "./model/dates";
import { notificationRecipient } from "./model/loanRules";

/** Delay before retry N (after the first failed attempt). Then the event is marked failed. */
const RETRY_DELAYS_MS = [5_000, 30_000, 120_000, 600_000] as const;
// Longer than the n8n workflow's own retry budget, so we never abandon a call n8n is still finishing.
const DELIVERY_TIMEOUT_MS = 30_000;

export function reminderKey(loanId: string, asOf: string): string {
  return `reminder:${loanId}:${asOf}`;
}

/** The minimum the email needs: no ids of other users, no description, no message text. */
export const notificationPayload = internalQuery({
  args: { eventId: v.id("automationEvents") },
  handler: async (ctx, { eventId }) => {
    const event = await ctx.db.get(eventId);
    if (
      event?.kind !== "notification" ||
      event.status !== "pending" ||
      event.eventType === undefined
    ) {
      return null;
    }
    const loan = await ctx.db.get(event.loanId);
    if (loan === null) return null;
    const [tool, lender, borrower] = await Promise.all([
      ctx.db.get(loan.toolId),
      ctx.db.get(loan.lenderId),
      ctx.db.get(loan.borrowerId),
    ]);
    if (lender === null || borrower === null) return null;

    const recipientIsLender = notificationRecipient(event.eventType) === "lender";
    const recipient = recipientIsLender ? lender : borrower;
    const counterparty = recipientIsLender ? borrower : lender;
    const appUrl = readEnv("APP_URL") ?? "http://localhost:3000";
    return {
      eventId: event._id,
      type: event.eventType,
      occurredAt: new Date(event._creationTime).toISOString(),
      recipient: { email: recipient.email, firstName: recipient.firstName },
      counterparty: { firstName: counterparty.firstName },
      loan: {
        toolName: tool?.name ?? "a tool",
        startDate: loan.startDate,
        endDate: loan.endDate,
      },
      link: `${appUrl}/${recipientIsLender ? "incoming" : "requests"}`,
    };
  },
});

export const deliverNotification = internalAction({
  args: { eventId: v.id("automationEvents") },
  returns: v.null(),
  handler: async (ctx, { eventId }) => {
    const payload = await ctx.runQuery(internal.automation.notificationPayload, { eventId });
    if (payload === null) return null;

    let error: string | undefined;
    try {
      const body = JSON.stringify(payload);
      const timestamp = String(Math.floor(Date.now() / 1000));
      const signature = await signPayload({
        secret: requireEnv("LENDLOOP_WEBHOOK_SECRET"),
        timestamp,
        body,
      });
      const response = await fetch(requireEnv("N8N_NOTIFY_WEBHOOK_URL"), {
        method: "POST",
        headers: {
          "content-type": "application/json",
          [TIMESTAMP_HEADER]: timestamp,
          [SIGNATURE_HEADER]: signature,
          "idempotency-key": eventId,
        },
        body,
        signal: AbortSignal.timeout(DELIVERY_TIMEOUT_MS),
      });
      if (!response.ok) error = `n8n responded with HTTP ${response.status}`;
    } catch (caught: unknown) {
      error = caught instanceof Error ? caught.message : "Unknown delivery error";
    }
    await ctx.runMutation(
      internal.automation.recordDeliveryAttempt,
      error === undefined ? { eventId } : { eventId, error },
    );
    return null;
  },
});

export const recordDeliveryAttempt = internalMutation({
  args: { eventId: v.id("automationEvents"), error: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { eventId, error }) => {
    const event = await ctx.db.get(eventId);
    if (event === null || event.status !== "pending") return null;
    const attempts = event.attempts + 1;

    if (error === undefined) {
      await ctx.db.patch(eventId, { status: "sent", attempts, completedAt: Date.now() });
      return null;
    }
    const retryDelay = RETRY_DELAYS_MS[attempts - 1];
    if (retryDelay === undefined) {
      console.error(`Notification ${eventId} failed after ${attempts} attempts: ${error}`);
      await ctx.db.patch(eventId, {
        status: "failed",
        attempts,
        lastError: error,
        completedAt: Date.now(),
      });
      return null;
    }
    console.warn(`Notification ${eventId} attempt ${attempts} failed, retrying: ${error}`);
    await ctx.db.patch(eventId, { attempts, lastError: error });
    await ctx.scheduler.runAfter(retryDelay, internal.automation.deliverNotification, { eventId });
    return null;
  },
});

/** Approved loans past their end date that have not had today's reminder yet. */
export const overdueLoans = internalQuery({
  args: { asOf: v.string() },
  handler: async (ctx, { asOf }) => {
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_status_end_date", (q) => q.eq("status", "approved").lt("endDate", asOf))
      .take(500);
    const due = await Promise.all(
      loans.map(async (loan) => {
        const key = reminderKey(loan._id, asOf);
        const existing = await ctx.db
          .query("automationEvents")
          .withIndex("by_idempotency_key", (q) => q.eq("idempotencyKey", key))
          .unique();
        if (existing?.status === "sent") return undefined;
        const [tool, borrower, lender] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.borrowerId),
          ctx.db.get(loan.lenderId),
        ]);
        if (borrower === null) return undefined;
        return {
          loanId: loan._id,
          reminderKey: key,
          borrower: { email: borrower.email, firstName: borrower.firstName },
          lender: { firstName: lender?.firstName ?? "your neighbor" },
          toolName: tool?.name ?? "a tool",
          endDate: loan.endDate,
          daysOverdue: daysBetween(loan.endDate, asOf),
        };
      }),
    );
    return due.filter((item) => item !== undefined);
  },
});

/** Idempotent on `reminderKey`: retries and re-runs never create a second record. */
export const recordReminder = internalMutation({
  args: {
    loanId: v.id("loans"),
    reminderKey: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
    error: v.optional(v.string()),
  },
  returns: v.union(
    v.literal("created"),
    v.literal("updated"),
    v.literal("duplicate"),
    v.literal("unknown_loan"),
  ),
  handler: async (ctx, args) => {
    const loan = await ctx.db.get(args.loanId);
    if (loan === null || !args.reminderKey.startsWith(`reminder:${args.loanId}:`))
      return "unknown_loan";

    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_idempotency_key", (q) => q.eq("idempotencyKey", args.reminderKey))
      .unique();
    if (existing?.status === "sent") return "duplicate";

    const now = Date.now();
    const lastError = args.error?.slice(0, 500);
    if (existing !== null) {
      await ctx.db.patch(existing._id, {
        status: args.status,
        attempts: existing.attempts + 1,
        completedAt: now,
        ...(lastError === undefined ? {} : { lastError }),
      });
      return "updated";
    }
    await ctx.db.insert("automationEvents", {
      loanId: loan._id,
      kind: "reminder",
      status: args.status,
      attempts: 1,
      idempotencyKey: args.reminderKey,
      completedAt: now,
      ...(lastError === undefined ? {} : { lastError }),
    });
    return "created";
  },
});

/** Idempotent on the n8n execution id. */
export const recordFailure = internalMutation({
  args: {
    executionId: v.string(),
    workflowName: v.string(),
    nodeName: v.optional(v.string()),
    message: v.string(),
    executionUrl: v.optional(v.string()),
  },
  returns: v.union(v.literal("created"), v.literal("duplicate")),
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("automationFailures")
      .withIndex("by_execution_id", (q) => q.eq("executionId", args.executionId))
      .unique();
    if (existing !== null) return "duplicate";
    await ctx.db.insert("automationFailures", { ...args, message: args.message.slice(0, 1000) });
    return "created";
  },
});
