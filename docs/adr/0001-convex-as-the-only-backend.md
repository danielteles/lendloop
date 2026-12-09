# 0001: Convex is the only backend; RBAC lives in function wrappers

**Status:** accepted

## Context

The brief requires RBAC to be "enforced in Convex functions, not just the UI". Next.js could also host server actions and API routes. Then authorization would be split across two places.

## Options

1. Next.js server actions call Convex with a service key. Authorization lives in Next.js.
2. The browser calls Convex directly with the Clerk JWT. Authorization lives in Convex.

## Decision

Option 2. Every public Convex function is built from `userQuery` / `userMutation` / `adminQuery` / `adminMutation` (built on `convex-helpers` custom functions). These wrappers resolve and inject `ctx.viewer`. Resource checks live in `convex/lib/access.ts`. Loan transitions live in a pure state machine (`convex/model/loanRules.ts`).

## Consequences

- There is one place to audit, and the UI cannot bypass it. Tests call the real functions with different identities.
- Realtime UI comes for free with Convex queries.
- Next.js stays thin. The landing page is the only server-side data read, and it uses a public query.
