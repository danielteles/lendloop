/**
 * Demo data for local review: `pnpm seed`. Internal, so it needs the deployment admin key.
 * Seeded neighbors use @example.com addresses; every email lands in Mailpit.
 */
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import { enqueueLoanNotification } from "./lib/outbox";
import { toIsoDate } from "./model/dates";
import type { ToolCategory, ToolCondition } from "./model/domain";

const DAY_MS = 86_400_000;

const NEIGHBORS = [
  { key: "maya", firstName: "Maya", isTrustedLender: true },
  { key: "omar", firstName: "Omar", isTrustedLender: false },
  { key: "lena", firstName: "Lena", isTrustedLender: false },
] as const;

type SeedTool = {
  readonly owner: (typeof NEIGHBORS)[number]["key"];
  readonly name: string;
  readonly category: ToolCategory;
  readonly condition: ToolCondition;
  readonly description: string;
};

const TOOLS: readonly SeedTool[] = [
  {
    owner: "maya",
    name: "Cordless drill (18V)",
    category: "power_tools",
    condition: "good",
    description: "Two batteries and a bit set included.",
  },
  {
    owner: "maya",
    name: "Pressure washer",
    category: "cleaning",
    condition: "like_new",
    description: "Great for patios and bikes. Bring your own hose.",
  },
  {
    owner: "omar",
    name: "4-person tent",
    category: "camping",
    condition: "good",
    description: "Pops up in 10 minutes. Includes footprint.",
  },
  {
    owner: "omar",
    name: "Hedge trimmer",
    category: "garden",
    condition: "fair",
    description: "Electric, 50 cm blade. Extension cord not included.",
  },
  {
    owner: "lena",
    name: "Stand mixer",
    category: "kitchen",
    condition: "like_new",
    description: "With dough hook, whisk, and paddle.",
  },
  {
    owner: "lena",
    name: "Socket wrench set",
    category: "hand_tools",
    condition: "worn",
    description: "Metric and imperial. One 10 mm missing (of course).",
  },
];

export const run = internalMutation({
  args: { notify: v.optional(v.boolean()) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("tools").first();
    if (existing !== null) return "Skipped: the database already has listings.";

    const userIds = new Map<string, Id<"users">>();
    for (const neighbor of NEIGHBORS) {
      const id = await ctx.db.insert("users", {
        clerkId: `seed_${neighbor.key}`,
        email: `${neighbor.key}@example.com`,
        firstName: neighbor.firstName,
        role: "user",
        isTrustedLender: neighbor.isTrustedLender,
      });
      userIds.set(neighbor.key, id);
    }
    const idOf = (key: string): Id<"users"> => {
      const id = userIds.get(key);
      if (id === undefined) throw new Error(`Unknown seed user ${key}`);
      return id;
    };

    const toolIds: Id<"tools">[] = [];
    for (const tool of TOOLS) {
      toolIds.push(
        await ctx.db.insert("tools", {
          ownerId: idOf(tool.owner),
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          status: "listed",
        }),
      );
    }
    const [drill, washer, tent] = toolIds;
    if (drill === undefined || washer === undefined || tent === undefined)
      throw new Error("Seed tools missing");

    const today = Date.now();
    const date = (offsetDays: number): string => toIsoDate(today + offsetDays * DAY_MS);

    // Overdue: picked up by the daily reminder workflow.
    await ctx.db.insert("loans", {
      toolId: drill,
      lenderId: idOf("maya"),
      borrowerId: idOf("omar"),
      startDate: date(-6),
      endDate: date(-2),
      status: "approved",
      decidedAt: today - 7 * DAY_MS,
    });
    // On loan, not overdue.
    await ctx.db.insert("loans", {
      toolId: tent,
      lenderId: idOf("omar"),
      borrowerId: idOf("lena"),
      startDate: date(-1),
      endDate: date(3),
      status: "approved",
      decidedAt: today - 2 * DAY_MS,
    });
    // Pending: triggers a "loan.requested" notification to Maya when notify=true.
    const pending = await ctx.db.insert("loans", {
      toolId: washer,
      lenderId: idOf("maya"),
      borrowerId: idOf("lena"),
      startDate: date(2),
      endDate: date(4),
      message: "Spring cleaning weekend!",
      status: "pending",
    });
    if (args.notify === true) await enqueueLoanNotification(ctx, pending, "loan.requested");

    return `Seeded ${NEIGHBORS.length} neighbors, ${TOOLS.length} tools, 3 loans.`;
  },
});
