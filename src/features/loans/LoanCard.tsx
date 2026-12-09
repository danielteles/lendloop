"use client";

import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import type { api } from "@convex/_generated/api";
import type { LoanStatus } from "@convex/model/domain";
import { formatDateRange, timeAgo } from "@/shared/lib/dates";
import { Badge, type BadgeTone } from "@/shared/ui/Badge";
import { activityLabel } from "./activity";
import { LoanActions, type LoanPerspective } from "./LoanActions";

export type LoanSummary = FunctionReturnType<typeof api.loans.myRequests>[number];

const STATUS_BADGES = {
  pending: { tone: "blue", label: "Pending" },
  approved: { tone: "green", label: "Approved" },
  declined: { tone: "neutral", label: "Declined" },
  cancelled: { tone: "neutral", label: "Cancelled" },
  returned: { tone: "neutral", label: "Returned" },
} as const satisfies Record<LoanStatus, { tone: BadgeTone; label: string }>;

function counterpartyLine(loan: LoanSummary, perspective: LoanPerspective): string {
  switch (perspective) {
    case "borrower":
      return `From ${loan.lender.firstName}`;
    case "lender":
      return `Requested by ${loan.borrower.firstName}`;
    case "admin":
      return `${loan.borrower.firstName} borrowing from ${loan.lender.firstName}`;
    default: {
      const unreachable: never = perspective;
      return unreachable;
    }
  }
}

export function LoanCard({
  loan,
  perspective,
}: {
  loan: LoanSummary;
  perspective: LoanPerspective;
}) {
  // Captured once per mount so render stays pure; good enough for "2 days ago".
  const [now] = useState(() => Date.now());
  const badge = STATUS_BADGES[loan.status];
  return (
    <li className="space-y-3 px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-medium text-stone-900">
            {loan.tool.name}
            {loan.tool.isRemoved ? (
              <span className="ml-2 text-xs font-normal text-stone-400">(listing removed)</span>
            ) : null}
          </p>
          <p className="text-sm text-stone-500">
            {formatDateRange(loan.startDate, loan.endDate)} · {counterpartyLine(loan, perspective)}
            {perspective === "borrower" && loan.lender.isTrustedLender ? " · Trusted Lender" : ""}
          </p>
        </div>
        <div className="flex gap-2">
          {loan.isOverdue ? <Badge tone="red">Overdue</Badge> : null}
          <Badge tone={badge.tone}>{badge.label}</Badge>
        </div>
      </div>
      {loan.message === undefined ? null : (
        <blockquote className="border-l-2 border-stone-200 pl-3 text-sm text-stone-600">
          {loan.message}
        </blockquote>
      )}
      <LoanActions loanId={loan._id} status={loan.status} perspective={perspective} />
      {loan.activity.length === 0 ? null : (
        <ul aria-label="Automation activity" className="space-y-1 border-t border-stone-100 pt-3">
          {loan.activity.map((item) => (
            <li key={item._id} className="flex items-center gap-2 text-xs text-stone-500">
              <span
                aria-hidden="true"
                className={`size-1.5 rounded-full ${
                  item.status === "sent"
                    ? "bg-emerald-500"
                    : item.status === "failed"
                      ? "bg-red-500"
                      : "bg-stone-300"
                }`}
              />
              {activityLabel(item)} · {timeAgo(item.at, now)}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
