/**
 * Transactional outbox: the automation event row and the scheduled delivery are written in
 * the same mutation as the state change, so a notification is sent if and only if the
 * change commits.
 */
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { LoanEventType } from "../model/domain";

export async function enqueueLoanNotification(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  eventType: LoanEventType,
): Promise<void> {
  const eventId = await ctx.db.insert("automationEvents", {
    loanId,
    kind: "notification",
    eventType,
    status: "pending",
    attempts: 0,
  });
  await ctx.scheduler.runAfter(0, internal.automation.deliverNotification, { eventId });
}
