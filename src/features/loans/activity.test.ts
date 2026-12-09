import { describe, expect, it } from "vitest";
import { activityLabel } from "./activity";

describe("activityLabel", () => {
  it("says who was emailed and about what", () => {
    expect(
      activityLabel({ kind: "notification", eventType: "loan.approved", status: "sent" }),
    ).toBe("Emailed borrower about the approval");
    expect(
      activityLabel({ kind: "notification", eventType: "loan.requested", status: "failed" }),
    ).toBe("Couldn't email lender about the new request");
  });

  it("describes reminder states", () => {
    expect(activityLabel({ kind: "reminder", status: "sent" })).toBe("Sent overdue reminder");
    expect(activityLabel({ kind: "reminder", status: "pending" })).toBe(
      "Sending overdue reminder…",
    );
  });
});
