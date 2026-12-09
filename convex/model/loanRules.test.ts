import { describe, expect, it } from "vitest";
import { rangesOverlap } from "./dates";
import { checkRequestedRange, isOverdue, planTransition } from "./loanRules";

describe("planTransition", () => {
  it("lets the lender approve a pending request", () => {
    expect(planTransition({ status: "pending", action: "approve", party: "lender" })).toEqual({
      ok: true,
      to: "approved",
      event: "loan.approved",
    });
  });

  it("stops the borrower from approving their own request", () => {
    expect(planTransition({ status: "pending", action: "approve", party: "borrower" })).toEqual({
      ok: false,
      reason: "wrong_party",
    });
  });

  it("stops a stranger from acting on the loan", () => {
    expect(planTransition({ status: "pending", action: "cancel", party: undefined })).toEqual({
      ok: false,
      reason: "not_a_party",
    });
  });

  it("only marks approved loans as returned", () => {
    expect(planTransition({ status: "pending", action: "markReturned", party: "lender" })).toEqual({
      ok: false,
      reason: "invalid_state",
    });
    expect(
      planTransition({ status: "approved", action: "markReturned", party: "lender" }),
    ).toMatchObject({
      ok: true,
      to: "returned",
    });
  });

  it("refuses to decide a request twice", () => {
    expect(planTransition({ status: "declined", action: "approve", party: "lender" })).toEqual({
      ok: false,
      reason: "invalid_state",
    });
  });
});

describe("checkRequestedRange", () => {
  const today = "2026-12-09";

  it("accepts a same-day loan", () => {
    expect(checkRequestedRange({ startDate: today, endDate: today }, today)).toEqual({ ok: true });
  });

  it.each([
    [{ startDate: "2026-02-30", endDate: "2026-03-01" }, "invalid_date"],
    [{ startDate: "2026-12-12", endDate: "2026-12-10" }, "end_before_start"],
    [{ startDate: "2026-12-08", endDate: "2026-12-10" }, "in_past"],
    [{ startDate: "2026-12-10", endDate: "2027-01-10" }, "too_long"],
    [{ startDate: "2027-06-01", endDate: "2027-06-02" }, "too_far_ahead"],
  ] as const)("rejects %o as %s", (range, reason) => {
    expect(checkRequestedRange(range, today)).toEqual({ ok: false, reason });
  });
});

describe("rangesOverlap", () => {
  it("treats touching ranges as overlapping (hand-over day is shared)", () => {
    expect(
      rangesOverlap(
        { startDate: "2026-12-01", endDate: "2026-12-05" },
        { startDate: "2026-12-05", endDate: "2026-12-07" },
      ),
    ).toBe(true);
  });

  it("separates back-to-back ranges", () => {
    expect(
      rangesOverlap(
        { startDate: "2026-12-01", endDate: "2026-12-04" },
        { startDate: "2026-12-05", endDate: "2026-12-07" },
      ),
    ).toBe(false);
  });
});

describe("isOverdue", () => {
  it("flags approved loans past their end date only", () => {
    expect(isOverdue({ status: "approved", endDate: "2026-12-08" }, "2026-12-09")).toBe(true);
    expect(isOverdue({ status: "approved", endDate: "2026-12-09" }, "2026-12-09")).toBe(false);
    expect(isOverdue({ status: "returned", endDate: "2026-12-01" }, "2026-12-09")).toBe(false);
  });
});
