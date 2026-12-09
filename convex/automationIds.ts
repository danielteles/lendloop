import { v } from "convex/values";
import { internalQuery } from "./_generated/server";

/** Turns an untrusted id string from n8n into a typed loan id, or null. */
export const normalizeLoanId = internalQuery({
  args: { id: v.string() },
  handler: (ctx, { id }) => Promise.resolve(ctx.db.normalizeId("loans", id)),
});
