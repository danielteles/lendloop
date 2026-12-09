import { v } from "convex/values";
import {
  LOAN_EVENT_TYPES,
  LOAN_STATUSES,
  TOOL_CATEGORIES,
  TOOL_CONDITIONS,
  USER_ROLES,
} from "./model/domain";

export const vCategory = v.union(...TOOL_CATEGORIES.map((c) => v.literal(c)));
export const vCondition = v.union(...TOOL_CONDITIONS.map((c) => v.literal(c)));
export const vLoanStatus = v.union(...LOAN_STATUSES.map((s) => v.literal(s)));
export const vLoanEventType = v.union(...LOAN_EVENT_TYPES.map((e) => v.literal(e)));
export const vUserRole = v.union(...USER_ROLES.map((r) => v.literal(r)));

export const vAutomationKind = v.union(v.literal("notification"), v.literal("reminder"));
export const vAutomationStatus = v.union(
  v.literal("pending"),
  v.literal("sent"),
  v.literal("failed"),
);
