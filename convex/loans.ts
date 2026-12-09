import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { loanPartyOf } from "./lib/access";
import { appError } from "./lib/errors";
import { adminQuery, userMutation, userQuery, type Viewer } from "./lib/functions";
import { enqueueLoanNotification } from "./lib/outbox";
import { cleanText } from "./lib/text";
import { loanView } from "./lib/views";
import { rangesOverlap, toIsoDate, type DateRange } from "./model/dates";
import { LIMITS } from "./model/domain";
import {
  checkRequestedRange,
  planTransition,
  type LoanAction,
  type RangeCheck,
} from "./model/loanRules";

const RANGE_ERRORS = {
  invalid_date: "Pick valid dates.",
  end_before_start: "The end date must be on or after the start date.",
  in_past: "The start date can't be in the past.",
  too_long: `Loans can last at most ${LIMITS.maxLoanDays} days.`,
  too_far_ahead: `You can book at most ${LIMITS.maxAdvanceBookingDays} days ahead.`,
} as const satisfies Record<Extract<RangeCheck, { ok: false }>["reason"], string>;

async function approvedLoansOverlapping(
  ctx: MutationCtx,
  toolId: Id<"tools">,
  range: DateRange,
): Promise<Doc<"loans">[]> {
  const approved = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", "approved"))
    .collect();
  return approved.filter((loan) => rangesOverlap(loan, range));
}

export const request = userMutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
    message: v.optional(v.string()),
  },
  returns: v.id("loans"),
  handler: async (ctx, args) => {
    const tool = await ctx.db.get(args.toolId);
    if (tool === null || tool.status !== "listed")
      throw appError("NOT_FOUND", "Listing not found.");
    if (tool.ownerId === ctx.viewer._id)
      throw appError("INVALID_INPUT", "You can't borrow your own tool.");

    const range = { startDate: args.startDate, endDate: args.endDate };
    const check = checkRequestedRange(range, toIsoDate(Date.now()));
    if (!check.ok) throw appError("INVALID_INPUT", RANGE_ERRORS[check.reason]);

    if ((await approvedLoansOverlapping(ctx, tool._id, range)).length > 0) {
      throw appError("CONFLICT", "The tool is already lent out for some of those dates.");
    }
    const myPending = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) => q.eq("toolId", tool._id).eq("status", "pending"))
      .collect();
    if (
      myPending.some((loan) => loan.borrowerId === ctx.viewer._id && rangesOverlap(loan, range))
    ) {
      throw appError("CONFLICT", "You already have a pending request for those dates.");
    }

    const message =
      args.message === undefined || args.message.trim() === ""
        ? undefined
        : cleanText(args.message, "Message", { max: LIMITS.requestMessageMax });
    const loanId = await ctx.db.insert("loans", {
      toolId: tool._id,
      lenderId: tool.ownerId,
      borrowerId: ctx.viewer._id,
      ...range,
      ...(message === undefined ? {} : { message }),
      status: "pending",
    });
    await enqueueLoanNotification(ctx, loanId, "loan.requested");
    return loanId;
  },
});

const TRANSITION_ERRORS = {
  not_a_party: "You can only act on your own loans.",
  wrong_party: "That action belongs to the other side of this loan.",
  invalid_state: "This request has already moved on. Refresh to see its status.",
} as const;

async function applyLoanAction(
  ctx: MutationCtx & { viewer: Viewer },
  loanId: Id<"loans">,
  action: LoanAction,
): Promise<void> {
  const loan = await ctx.db.get(loanId);
  // Not-a-party and not-found look the same, so ids can't be probed.
  const party = loan === null ? undefined : loanPartyOf(ctx.viewer, loan);
  if (loan === null || party === undefined) throw appError("NOT_FOUND", "Loan not found.");

  const plan = planTransition({ status: loan.status, action, party });
  if (!plan.ok) {
    throw appError(
      plan.reason === "invalid_state" ? "CONFLICT" : "FORBIDDEN",
      TRANSITION_ERRORS[plan.reason],
    );
  }

  const now = Date.now();
  if (action === "approve") {
    if ((await approvedLoansOverlapping(ctx, loan.toolId, loan)).length > 0) {
      throw appError("CONFLICT", "You already approved another loan for overlapping dates.");
    }
    const competing = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) => q.eq("toolId", loan.toolId).eq("status", "pending"))
      .collect();
    for (const other of competing) {
      if (other._id !== loan._id && rangesOverlap(other, loan)) {
        await ctx.db.patch(other._id, { status: "declined", decidedAt: now });
        await enqueueLoanNotification(ctx, other._id, "loan.declined");
      }
    }
  }

  await ctx.db.patch(loan._id, {
    status: plan.to,
    ...(action === "markReturned" ? { returnedAt: now } : { decidedAt: now }),
  });
  await enqueueLoanNotification(ctx, loan._id, plan.event);
}

const loanActionArgs = { loanId: v.id("loans") };

export const approve = userMutation({
  args: loanActionArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    await applyLoanAction(ctx, args.loanId, "approve");
    return null;
  },
});

export const decline = userMutation({
  args: loanActionArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    await applyLoanAction(ctx, args.loanId, "decline");
    return null;
  },
});

export const cancel = userMutation({
  args: loanActionArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    await applyLoanAction(ctx, args.loanId, "cancel");
    return null;
  },
});

export const markReturned = userMutation({
  args: loanActionArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    await applyLoanAction(ctx, args.loanId, "markReturned");
    return null;
  },
});

const LIST_LIMIT = 100;

export const myRequests = userQuery({
  args: {},
  handler: async (ctx) => {
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", ctx.viewer._id))
      .order("desc")
      .take(LIST_LIMIT);
    const today = toIsoDate(Date.now());
    return Promise.all(loans.map((loan) => loanView(ctx, loan, today)));
  },
});

export const incoming = userQuery({
  args: {},
  handler: async (ctx) => {
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", ctx.viewer._id))
      .order("desc")
      .take(LIST_LIMIT);
    const today = toIsoDate(Date.now());
    return Promise.all(loans.map((loan) => loanView(ctx, loan, today)));
  },
});

export const listAll = adminQuery({
  args: {},
  handler: async (ctx) => {
    const loans = await ctx.db
      .query("loans")
      .order("desc")
      .take(LIST_LIMIT * 2);
    const today = toIsoDate(Date.now());
    return Promise.all(loans.map((loan) => loanView(ctx, loan, today)));
  },
});
