/** Read-model helpers that shape documents for the UI without leaking other users' data. */
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { isOverdue } from "../model/loanRules";

export type Availability =
  { readonly state: "available" } | { readonly state: "on_loan"; readonly until: string };

export async function toolAvailability(
  ctx: QueryCtx,
  toolId: Id<"tools">,
  today: string,
): Promise<Availability> {
  const approved = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", "approved"))
    .collect();
  const current = approved.find((loan) => loan.startDate <= today);
  return current === undefined
    ? { state: "available" }
    : { state: "on_loan", until: current.endDate };
}

const ACTIVITY_LIMIT = 5;

export async function loanActivity(ctx: QueryCtx, loanId: Id<"loans">) {
  const events = await ctx.db
    .query("automationEvents")
    .withIndex("by_loan", (q) => q.eq("loanId", loanId))
    .order("desc")
    .take(ACTIVITY_LIMIT);
  return events.map((event) => ({
    _id: event._id,
    kind: event.kind,
    eventType: event.eventType,
    status: event.status,
    at: event.completedAt ?? event._creationTime,
  }));
}

/** A loan as one of its parties (or an admin) sees it: first names only, no emails. */
export async function loanView(ctx: QueryCtx, loan: Doc<"loans">, today: string) {
  const [tool, lender, borrower, activity] = await Promise.all([
    ctx.db.get(loan.toolId),
    ctx.db.get(loan.lenderId),
    ctx.db.get(loan.borrowerId),
    loanActivity(ctx, loan._id),
  ]);
  return {
    _id: loan._id,
    _creationTime: loan._creationTime,
    status: loan.status,
    startDate: loan.startDate,
    endDate: loan.endDate,
    message: loan.message,
    isOverdue: isOverdue(loan, today),
    tool: {
      _id: loan.toolId,
      name: tool?.name ?? "Removed tool",
      isRemoved: tool?.status !== "listed",
    },
    lender: {
      firstName: lender?.firstName ?? "Unknown",
      isTrustedLender: lender?.isTrustedLender ?? false,
    },
    borrower: { firstName: borrower?.firstName ?? "Unknown" },
    activity,
  };
}
