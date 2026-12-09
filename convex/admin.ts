import { adminQuery } from "./lib/functions";

export const recentAutomationFailures = adminQuery({
  args: {},
  handler: async (ctx) => {
    const failures = await ctx.db.query("automationFailures").order("desc").take(50);
    const failedEvents = (await ctx.db.query("automationEvents").order("desc").take(500)).filter(
      (event) => event.status === "failed",
    );
    return {
      workflowFailures: failures.map((f) => ({
        _id: f._id,
        at: f._creationTime,
        workflowName: f.workflowName,
        nodeName: f.nodeName,
        message: f.message,
        executionUrl: f.executionUrl,
      })),
      failedDeliveries: failedEvents.map((e) => ({
        _id: e._id,
        at: e.completedAt ?? e._creationTime,
        kind: e.kind,
        eventType: e.eventType,
        attempts: e.attempts,
        lastError: e.lastError,
      })),
    };
  },
});
