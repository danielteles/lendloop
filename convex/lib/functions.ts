/**
 * The only door into authenticated data. Every public query and mutation that is not
 * explicitly public is built from these wrappers, so RBAC lives in the backend, not the UI.
 */
import { customCtx, customMutation, customQuery } from "convex-helpers/server/customFunctions";
import type { Doc } from "../_generated/dataModel";
import { mutation, query, type QueryCtx } from "../_generated/server";
import { appError } from "./errors";

export type Viewer = Doc<"users">;

async function loadViewer(ctx: Pick<QueryCtx, "auth" | "db">): Promise<Viewer> {
  const identity = await ctx.auth.getUserIdentity();
  if (identity === null) throw appError("UNAUTHENTICATED", "Please sign in.");
  const viewer = await ctx.db
    .query("users")
    .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
    .unique();
  if (viewer === null) throw appError("UNAUTHENTICATED", "Your account is still being set up.");
  return viewer;
}

async function loadAdmin(ctx: Pick<QueryCtx, "auth" | "db">): Promise<Viewer> {
  const viewer = await loadViewer(ctx);
  if (viewer.role !== "admin") throw appError("FORBIDDEN", "Admins only.");
  return viewer;
}

export const userQuery = customQuery(
  query,
  customCtx(async (ctx) => ({ viewer: await loadViewer(ctx) })),
);
export const userMutation = customMutation(
  mutation,
  customCtx(async (ctx) => ({ viewer: await loadViewer(ctx) })),
);
export const adminQuery = customQuery(
  query,
  customCtx(async (ctx) => ({ viewer: await loadAdmin(ctx) })),
);
export const adminMutation = customMutation(
  mutation,
  customCtx(async (ctx) => ({ viewer: await loadAdmin(ctx) })),
);
