/**
 * Ubiquitous language for LendLoop. Pure data — no Convex, React, or network imports,
 * so it is shared by the backend (validators, rules) and the UI (labels, selects).
 */

export const TOOL_CATEGORIES = [
  "power_tools",
  "hand_tools",
  "garden",
  "kitchen",
  "camping",
  "cleaning",
  "other",
] as const;
export type ToolCategory = (typeof TOOL_CATEGORIES)[number];

export const CATEGORY_LABELS = {
  power_tools: "Power tools",
  hand_tools: "Hand tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  cleaning: "Cleaning",
  other: "Other",
} as const satisfies Record<ToolCategory, string>;

export const TOOL_CONDITIONS = ["like_new", "good", "fair", "worn"] as const;
export type ToolCondition = (typeof TOOL_CONDITIONS)[number];

export const CONDITION_LABELS = {
  like_new: "Like new",
  good: "Good",
  fair: "Fair",
  worn: "Well-used",
} as const satisfies Record<ToolCondition, string>;

export const LOAN_STATUSES = ["pending", "approved", "declined", "cancelled", "returned"] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

/** Events sent to the n8n request-notification workflow. Past tense: they are facts. */
export const LOAN_EVENT_TYPES = [
  "loan.requested",
  "loan.approved",
  "loan.declined",
  "loan.cancelled",
  "loan.returned",
] as const;
export type LoanEventType = (typeof LOAN_EVENT_TYPES)[number];

export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const LIMITS = {
  toolNameMin: 2,
  toolNameMax: 80,
  descriptionMax: 500,
  requestMessageMax: 280,
  maxLoanDays: 30,
  maxAdvanceBookingDays: 90,
} as const;
