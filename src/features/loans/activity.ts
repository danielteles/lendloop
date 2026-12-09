import type { LoanEventType } from "@convex/model/domain";

type ActivityItem = {
  kind: "notification" | "reminder";
  eventType?: LoanEventType | undefined;
  status: "pending" | "sent" | "failed";
};

const NOTIFICATIONS = {
  "loan.requested": { to: "lender", about: "the new request" },
  "loan.approved": { to: "borrower", about: "the approval" },
  "loan.declined": { to: "borrower", about: "the decline" },
  "loan.cancelled": { to: "lender", about: "the cancellation" },
  "loan.returned": { to: "borrower", about: "the return" },
} as const satisfies Record<LoanEventType, { to: string; about: string }>;

export function activityLabel(item: ActivityItem): string {
  if (item.kind === "reminder" || item.eventType === undefined) {
    const what = item.kind === "reminder" ? "overdue reminder" : "notification";
    if (item.status === "pending") return `Sending ${what}…`;
    return item.status === "sent" ? `Sent ${what}` : `Couldn't send ${what}`;
  }
  const { to, about } = NOTIFICATIONS[item.eventType];
  switch (item.status) {
    case "pending":
      return `Emailing ${to} about ${about}…`;
    case "sent":
      return `Emailed ${to} about ${about}`;
    case "failed":
      return `Couldn't email ${to} about ${about}`;
    default: {
      const unreachable: never = item.status;
      return unreachable;
    }
  }
}
