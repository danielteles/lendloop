/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

const ana = { subject: "user_ana", email: "ana@example.com", givenName: "Ana" };
const ben = { subject: "user_ben", email: "ben@example.com", givenName: "Ben" };
const cleo = { subject: "user_cleo", email: "cleo@example.com", givenName: "Cleo" };
const admin = { subject: "user_admin", email: "admin@example.com", givenName: "Ada" };

const drill = {
  name: "Cordless drill",
  category: "power_tools",
  condition: "good",
  description: "18V",
} as const;

async function setup() {
  const t = convexTest(schema, modules);
  const asAna = t.withIdentity(ana);
  const asBen = t.withIdentity(ben);
  const asCleo = t.withIdentity(cleo);
  const asAdmin = t.withIdentity(admin);
  await Promise.all(
    [asAna, asBen, asCleo, asAdmin].map((user) => user.mutation(api.users.store, {})),
  );
  const toolId = await asAna.mutation(api.tools.create, drill);
  return { t, asAna, asBen, asCleo, asAdmin, toolId };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-09T12:00:00Z"));
  vi.stubEnv("ADMIN_EMAILS", "admin@example.com");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("listings", () => {
  it("exposes only name and category publicly", async () => {
    const { t } = await setup();
    const tools = await t.query(api.tools.listPublic, {});
    expect(tools).toHaveLength(1);
    expect(Object.keys(tools[0] ?? {}).sort()).toEqual(["_id", "category", "name"]);
  });

  it("requires sign-in to browse", async () => {
    const { t } = await setup();
    await expect(t.query(api.tools.browse, {})).rejects.toThrow(/sign in/i);
  });

  it("stops users from editing or removing someone else's listing", async () => {
    const { asBen, toolId } = await setup();
    await expect(
      asBen.mutation(api.tools.update, { toolId, ...drill, name: "Mine now" }),
    ).rejects.toThrow(/your own listings/);
    await expect(asBen.mutation(api.tools.remove, { toolId })).rejects.toThrow(/your own listings/);
  });

  it("lets an admin remove any listing, but not edit it", async () => {
    const { t, asAdmin, toolId } = await setup();
    await expect(asAdmin.mutation(api.tools.update, { toolId, ...drill })).rejects.toThrow(
      /your own listings/,
    );
    await asAdmin.mutation(api.tools.remove, { toolId });
    expect(await t.query(api.tools.listPublic, {})).toEqual([]);
  });
});

describe("loans", () => {
  const dates = { startDate: "2026-12-10", endDate: "2026-12-12" };

  it("runs the happy path and queues a notification for each step", async () => {
    const { t, asAna, asBen, toolId } = await setup();
    const loanId = await asBen.mutation(api.loans.request, { toolId, ...dates });
    await asAna.mutation(api.loans.approve, { loanId });
    await asAna.mutation(api.loans.markReturned, { loanId });

    const events = await t.run((ctx) =>
      ctx.db
        .query("automationEvents")
        .withIndex("by_loan", (q) => q.eq("loanId", loanId))
        .collect(),
    );
    expect(events.map((e) => e.eventType)).toEqual([
      "loan.requested",
      "loan.approved",
      "loan.returned",
    ]);
  });

  it("does not let a borrower approve their own request", async () => {
    const { asBen, toolId } = await setup();
    const loanId = await asBen.mutation(api.loans.request, { toolId, ...dates });
    await expect(asBen.mutation(api.loans.approve, { loanId })).rejects.toThrow(/other side/);
  });

  it("hides loans from users who are not a party", async () => {
    const { asBen, asCleo, toolId } = await setup();
    const loanId = await asBen.mutation(api.loans.request, { toolId, ...dates });
    await expect(asCleo.mutation(api.loans.decline, { loanId })).rejects.toThrow(/not found/i);
    expect(await asCleo.query(api.loans.incoming, {})).toEqual([]);
  });

  it("auto-declines overlapping requests when one is approved", async () => {
    const { asAna, asBen, asCleo, toolId } = await setup();
    const bensLoan = await asBen.mutation(api.loans.request, { toolId, ...dates });
    await asCleo.mutation(api.loans.request, {
      toolId,
      startDate: "2026-12-11",
      endDate: "2026-12-13",
    });
    await asAna.mutation(api.loans.approve, { loanId: bensLoan });

    const [cleosRequest] = await asCleo.query(api.loans.myRequests, {});
    expect(cleosRequest?.status).toBe("declined");
    await expect(
      asCleo.mutation(api.loans.request, {
        toolId,
        startDate: "2026-12-12",
        endDate: "2026-12-14",
      }),
    ).rejects.toThrow(/already lent out/);
  });

  it("rejects borrowing your own tool", async () => {
    const { asAna, toolId } = await setup();
    await expect(asAna.mutation(api.loans.request, { toolId, ...dates })).rejects.toThrow(
      /own tool/,
    );
  });
});

describe("admin", () => {
  it("restricts admin functions to admins", async () => {
    const { asBen, asAdmin } = await setup();
    await expect(asBen.query(api.loans.listAll, {})).rejects.toThrow(/Admins only/);
    const users = await asAdmin.query(api.users.listForAdmin, {});
    const anaRow = users.find((u) => u.firstName === "Ana");
    if (anaRow === undefined) throw new Error("Ana missing");
    await expect(
      asBen.mutation(api.users.setTrustedLender, { userId: anaRow._id, isTrusted: true }),
    ).rejects.toThrow(/Admins only/);
    await asAdmin.mutation(api.users.setTrustedLender, { userId: anaRow._id, isTrusted: true });
    const [tool] = await asBen.query(api.tools.browse, {});
    expect(tool?.owner.isTrustedLender).toBe(true);
  });
});

describe("n8n write-backs", () => {
  it("records each overdue reminder once, however many times n8n retries", async () => {
    const { t, asAna, asBen, toolId } = await setup();
    const loanId = await asBen.mutation(api.loans.request, {
      toolId,
      startDate: "2026-12-09",
      endDate: "2026-12-10",
    });
    await asAna.mutation(api.loans.approve, { loanId });

    const asOf = "2026-12-12";
    const [due] = await t.query(internal.automation.overdueLoans, { asOf });
    expect(due).toMatchObject({ loanId, daysOverdue: 2, borrower: { firstName: "Ben" } });
    if (due === undefined) throw new Error("expected an overdue loan");

    const writeBack = { loanId, reminderKey: due.reminderKey, status: "sent" } as const;
    expect(await t.mutation(internal.automation.recordReminder, writeBack)).toBe("created");
    expect(await t.mutation(internal.automation.recordReminder, writeBack)).toBe("duplicate");
    expect(await t.query(internal.automation.overdueLoans, { asOf })).toEqual([]);
  });
});
