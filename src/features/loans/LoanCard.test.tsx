// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConvexError } from "convex/values";
import { describe, expect, it } from "vitest";
import type { Id } from "@convex/_generated/dataModel";
import { renderWithConvex } from "@/shared/testing/renderWithConvex";
import { LoanCard, type LoanSummary } from "./LoanCard";

const DAY_MS = 86_400_000;
// Test fixture ids: the one sanctioned cast is at this boundary.
const loanId = "loan_fixture" as Id<"loans">;

function aLoan(overrides: Partial<LoanSummary> = {}): LoanSummary {
  return {
    _id: loanId,
    _creationTime: Date.now() - 3 * DAY_MS,
    status: "pending",
    startDate: "2026-12-14",
    endDate: "2026-12-15",
    message: "Baking for the street party!",
    isOverdue: false,
    tool: { _id: "tool_fixture" as Id<"tools">, name: "Stand mixer", isRemoved: false },
    lender: { firstName: "Lena", isTrustedLender: false },
    borrower: { firstName: "Ben" },
    activity: [],
    ...overrides,
  };
}

describe("LoanCard", () => {
  it("lets the lender approve a pending request", async () => {
    const user = userEvent.setup();
    const { mutationCalls } = renderWithConvex(<LoanCard loan={aLoan()} perspective="lender" />);

    expect(screen.getByText(/Requested by Ben/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Approve" }));

    expect(mutationCalls()).toEqual([{ name: "loans:approve", args: { loanId } }]);
  });

  it("offers the borrower only a cancel action", () => {
    renderWithConvex(<LoanCard loan={aLoan()} perspective="borrower" />);

    expect(screen.getByRole("button", { name: "Cancel request" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Decline" })).not.toBeInTheDocument();
  });

  it("shows no actions once a loan is returned", () => {
    renderWithConvex(<LoanCard loan={aLoan({ status: "returned" })} perspective="lender" />);

    expect(screen.getByText("Returned")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows overdue status and recent automation activity", () => {
    const loan = aLoan({
      status: "approved",
      isOverdue: true,
      activity: [
        {
          _id: "event_fixture" as Id<"automationEvents">,
          kind: "reminder",
          eventType: undefined,
          status: "sent",
          at: Date.now() - 2 * DAY_MS,
        },
      ],
    });
    renderWithConvex(<LoanCard loan={loan} perspective="borrower" />);

    expect(screen.getByText("Overdue")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Automation activity" })).toHaveTextContent(
      "Sent overdue reminder · 2 days ago",
    );
  });

  it("shows the server's message when an action is rejected", async () => {
    const user = userEvent.setup();
    renderWithConvex(<LoanCard loan={aLoan()} perspective="lender" />, () =>
      Promise.reject(
        new ConvexError({
          code: "CONFLICT",
          message: "This request has already moved on. Refresh to see its status.",
        }),
      ),
    );

    await user.click(screen.getByRole("button", { name: "Approve" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This request has already moved on");
  });
});
