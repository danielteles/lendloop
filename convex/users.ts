import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { isAdminEmail } from "./lib/env";
import { appError } from "./lib/errors";
import { adminMutation, adminQuery } from "./lib/functions";

/**
 * Called by the client right after Clerk sign-in. Creates or refreshes the user row from
 * the verified JWT; the role comes from the ADMIN_EMAILS allowlist, never from the client.
 */
export const store = mutation({
  args: {},
  returns: v.id("users"),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (identity === null) throw appError("UNAUTHENTICATED", "Please sign in.");
    const email = identity.email;
    if (email === undefined) {
      throw appError(
        "INVALID_INPUT",
        "Your Clerk session token has no email claim. Add it under Clerk → Sessions → Customize session token (see README), then sign in again.",
      );
    }
    const firstName =
      identity.givenName ?? identity.name?.split(" ")[0] ?? email.split("@")[0] ?? "Neighbor";
    const role = isAdminEmail(email) ? "admin" : "user";

    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();
    if (existing === null) {
      return ctx.db.insert("users", {
        clerkId: identity.subject,
        email,
        firstName,
        role,
        isTrustedLender: false,
      });
    }
    const hasChanged =
      existing.email !== email || existing.firstName !== firstName || existing.role !== role;
    if (hasChanged) await ctx.db.patch(existing._id, { email, firstName, role });
    return existing._id;
  },
});

/** The signed-in user's own profile, or null before provisioning. Never throws. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (identity === null) return null;
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();
    if (user === null) return null;
    return {
      _id: user._id,
      firstName: user.firstName,
      role: user.role,
      isTrustedLender: user.isTrustedLender,
    };
  },
});

export const listForAdmin = adminQuery({
  args: {},
  handler: async (ctx) => {
    const users = await ctx.db.query("users").take(500);
    return Promise.all(
      users.map(async (user) => {
        const listings = await ctx.db
          .query("tools")
          .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
          .collect();
        return {
          _id: user._id,
          firstName: user.firstName,
          email: user.email,
          role: user.role,
          isTrustedLender: user.isTrustedLender,
          activeListings: listings.filter((t) => t.status === "listed").length,
        };
      }),
    );
  },
});

export const setTrustedLender = adminMutation({
  args: { userId: v.id("users"), isTrusted: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (user === null) throw appError("NOT_FOUND", "User not found.");
    await ctx.db.patch(user._id, { isTrustedLender: args.isTrusted });
    return null;
  },
});
