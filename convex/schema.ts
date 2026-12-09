import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  vAutomationKind,
  vAutomationStatus,
  vCategory,
  vCondition,
  vLoanEventType,
  vLoanStatus,
  vUserRole,
} from "./validators";

export default defineSchema({
  /** Provisioned from the Clerk identity on sign-in. Only what the app needs. */
  users: defineTable({
    clerkId: v.string(),
    email: v.string(),
    firstName: v.string(),
    role: vUserRole,
    isTrustedLender: v.boolean(),
  }).index("by_clerk_id", ["clerkId"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: vCategory,
    condition: vCondition,
    description: v.string(),
    /** Soft delete keeps loan history readable after a listing is removed. */
    status: v.union(v.literal("listed"), v.literal("removed")),
    removedBy: v.optional(v.id("users")),
  })
    .index("by_status_category", ["status", "category"])
    .index("by_owner", ["ownerId"]),

  loans: defineTable({
    toolId: v.id("tools"),
    lenderId: v.id("users"),
    borrowerId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    message: v.optional(v.string()),
    status: vLoanStatus,
    decidedAt: v.optional(v.number()),
    returnedAt: v.optional(v.number()),
  })
    .index("by_tool_status", ["toolId", "status"])
    .index("by_borrower", ["borrowerId"])
    .index("by_lender", ["lenderId"])
    .index("by_status_end_date", ["status", "endDate"]),

  /** Every outbound notification and every reminder write-back, per loan. */
  automationEvents: defineTable({
    loanId: v.id("loans"),
    kind: vAutomationKind,
    eventType: v.optional(vLoanEventType),
    status: vAutomationStatus,
    attempts: v.number(),
    lastError: v.optional(v.string()),
    /** Reminders: `reminder:<loanId>:<asOf>` — makes n8n write-backs idempotent. */
    idempotencyKey: v.optional(v.string()),
    completedAt: v.optional(v.number()),
  })
    .index("by_loan", ["loanId"])
    .index("by_idempotency_key", ["idempotencyKey"]),

  /** Reported by the n8n error workflow so failed runs are visible in the admin view. */
  automationFailures: defineTable({
    executionId: v.string(),
    workflowName: v.string(),
    nodeName: v.optional(v.string()),
    message: v.string(),
    executionUrl: v.optional(v.string()),
  }).index("by_execution_id", ["executionId"]),
});
