import { daysBetween, isIsoDate, type DateRange } from "./dates";
import { LIMITS, type LoanEventType, type LoanStatus } from "./domain";

export type LoanParty = "lender" | "borrower";
export type LoanAction = "approve" | "decline" | "cancel" | "markReturned";

type Transition = {
  readonly from: LoanStatus;
  readonly to: LoanStatus;
  readonly by: LoanParty;
  readonly event: LoanEventType;
};

/** The whole loan lifecycle. Anything not listed here is not allowed. */
const TRANSITIONS = {
  approve: { from: "pending", to: "approved", by: "lender", event: "loan.approved" },
  decline: { from: "pending", to: "declined", by: "lender", event: "loan.declined" },
  cancel: { from: "pending", to: "cancelled", by: "borrower", event: "loan.cancelled" },
  markReturned: { from: "approved", to: "returned", by: "lender", event: "loan.returned" },
} as const satisfies Record<LoanAction, Transition>;

export type TransitionPlan =
  | { readonly ok: true; readonly to: LoanStatus; readonly event: LoanEventType }
  | { readonly ok: false; readonly reason: "not_a_party" | "wrong_party" | "invalid_state" };

export function planTransition(args: {
  readonly status: LoanStatus;
  readonly action: LoanAction;
  readonly party: LoanParty | undefined;
}): TransitionPlan {
  const transition: Transition = TRANSITIONS[args.action];
  if (args.party === undefined) return { ok: false, reason: "not_a_party" };
  if (args.party !== transition.by) return { ok: false, reason: "wrong_party" };
  if (args.status !== transition.from) return { ok: false, reason: "invalid_state" };
  return { ok: true, to: transition.to, event: transition.event };
}

export type RangeCheck =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason:
        "invalid_date" | "end_before_start" | "in_past" | "too_long" | "too_far_ahead";
    };

export function checkRequestedRange(range: DateRange, today: string): RangeCheck {
  if (!isIsoDate(range.startDate) || !isIsoDate(range.endDate)) {
    return { ok: false, reason: "invalid_date" };
  }
  if (range.endDate < range.startDate) return { ok: false, reason: "end_before_start" };
  if (range.startDate < today) return { ok: false, reason: "in_past" };
  if (daysBetween(range.startDate, range.endDate) + 1 > LIMITS.maxLoanDays) {
    return { ok: false, reason: "too_long" };
  }
  if (daysBetween(today, range.startDate) > LIMITS.maxAdvanceBookingDays) {
    return { ok: false, reason: "too_far_ahead" };
  }
  return { ok: true };
}

export function isOverdue(
  loan: { readonly status: LoanStatus; readonly endDate: string },
  today: string,
): boolean {
  return loan.status === "approved" && loan.endDate < today;
}

/** Who must hear about an event: the other side of the action. */
export function notificationRecipient(event: LoanEventType): LoanParty {
  switch (event) {
    case "loan.requested":
    case "loan.cancelled":
      return "lender";
    case "loan.approved":
    case "loan.declined":
    case "loan.returned":
      return "borrower";
    default:
      return assertNever(event);
  }
}

export function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}
