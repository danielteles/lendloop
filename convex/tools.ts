import { v } from "convex/values";
import { query } from "./_generated/server";
import { assertCanEditTool, canManageTool } from "./lib/access";
import { appError } from "./lib/errors";
import { userMutation, userQuery } from "./lib/functions";
import { enqueueLoanNotification } from "./lib/outbox";
import { cleanText } from "./lib/text";
import { toolAvailability } from "./lib/views";
import { toIsoDate } from "./model/dates";
import { LIMITS } from "./model/domain";
import { vCategory, vCondition } from "./validators";

const PUBLIC_LIST_LIMIT = 100;
const BROWSE_LIMIT = 200;

/** Public landing page: name and category only. No owner, condition, or availability. */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_status_category", (q) => q.eq("status", "listed"))
      .order("desc")
      .take(PUBLIC_LIST_LIMIT);
    return tools.map((tool) => ({ _id: tool._id, name: tool.name, category: tool.category }));
  },
});

export const browse = userQuery({
  args: { category: v.optional(vCategory) },
  handler: async (ctx, args) => {
    const { category } = args;
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_status_category", (q) =>
        category === undefined
          ? q.eq("status", "listed")
          : q.eq("status", "listed").eq("category", category),
      )
      .order("desc")
      .take(BROWSE_LIMIT);
    const today = toIsoDate(Date.now());
    return Promise.all(
      tools.map(async (tool) => {
        const [owner, availability] = await Promise.all([
          ctx.db.get(tool.ownerId),
          toolAvailability(ctx, tool._id, today),
        ]);
        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          availability,
          isMine: tool.ownerId === ctx.viewer._id,
          canRemove: canManageTool(ctx.viewer, tool),
          owner: {
            firstName: owner?.firstName ?? "Unknown",
            isTrustedLender: owner?.isTrustedLender ?? false,
          },
        };
      }),
    );
  },
});

export const mine = userQuery({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", ctx.viewer._id))
      .order("desc")
      .collect();
    const today = toIsoDate(Date.now());
    const listed = tools.filter((tool) => tool.status === "listed");
    return Promise.all(
      listed.map(async (tool) => {
        const [pending, availability] = await Promise.all([
          ctx.db
            .query("loans")
            .withIndex("by_tool_status", (q) => q.eq("toolId", tool._id).eq("status", "pending"))
            .collect(),
          toolAvailability(ctx, tool._id, today),
        ]);
        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          availability,
          pendingRequestCount: pending.length,
        };
      }),
    );
  },
});

const toolFields = {
  name: v.string(),
  category: vCategory,
  condition: vCondition,
  description: v.string(),
};

export const create = userMutation({
  args: toolFields,
  returns: v.id("tools"),
  handler: async (ctx, args) => {
    return ctx.db.insert("tools", {
      ownerId: ctx.viewer._id,
      name: cleanText(args.name, "Name", { min: LIMITS.toolNameMin, max: LIMITS.toolNameMax }),
      category: args.category,
      condition: args.condition,
      description: cleanText(args.description, "Description", { max: LIMITS.descriptionMax }),
      status: "listed",
    });
  },
});

export const update = userMutation({
  args: { toolId: v.id("tools"), ...toolFields },
  returns: v.null(),
  handler: async (ctx, { toolId, ...fields }) => {
    const tool = await ctx.db.get(toolId);
    if (tool === null) throw appError("NOT_FOUND", "Listing not found.");
    assertCanEditTool(ctx.viewer, tool);
    await ctx.db.patch(tool._id, {
      name: cleanText(fields.name, "Name", { min: LIMITS.toolNameMin, max: LIMITS.toolNameMax }),
      category: fields.category,
      condition: fields.condition,
      description: cleanText(fields.description, "Description", { max: LIMITS.descriptionMax }),
    });
    return null;
  },
});

/**
 * Owners remove their own listings; admins remove any listing. Pending requests are
 * auto-declined (and borrowers notified). Approved loans keep running until returned.
 */
export const remove = userMutation({
  args: { toolId: v.id("tools") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const tool = await ctx.db.get(args.toolId);
    if (tool === null) throw appError("NOT_FOUND", "Listing not found.");
    if (!canManageTool(ctx.viewer, tool)) {
      throw appError("FORBIDDEN", "You can only remove your own listings.");
    }
    if (tool.status === "removed") return null;

    await ctx.db.patch(tool._id, { status: "removed", removedBy: ctx.viewer._id });
    const pending = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) => q.eq("toolId", tool._id).eq("status", "pending"))
      .collect();
    for (const loan of pending) {
      await ctx.db.patch(loan._id, { status: "declined", decidedAt: Date.now() });
      await enqueueLoanNotification(ctx, loan._id, "loan.declined");
    }
    return null;
  },
});
