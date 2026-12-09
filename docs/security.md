# Security and data minimization

This file explains the security decisions in LendLoop and why I made them. The README has the short version.

## Threat model (scope of this exercise)

| Actor                                                     | Wants to                                                                        | Main controls                                                                                     |
| --------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Anonymous visitor                                         | Learn who owns what, or where people live                                       | The public query returns `{ name, category }` only. Every other route needs sign-in               |
| Signed-in neighbor                                        | Edit or delete others' listings, approve their own requests, read others' loans | Role wrappers, resource checks, the state machine, and `NOT_FOUND` for loans they are not part of |
| Network attacker / anyone who finds the n8n or Convex URL | Forge "approved" emails, inject fake reminders, replay requests                 | HMAC over the raw body, a 5-minute timestamp window, and idempotent write-backs                   |
| Leaked logs or execution history                          | Collect email addresses in bulk                                                 | Minimal payloads. n8n does not keep successful executions and deletes failed ones after 7 days    |

## Authentication

- Clerk issues the session. The Convex client sends the Clerk JWT, and Convex verifies it against `CLERK_JWT_ISSUER_DOMAIN` (`convex/auth.config.ts`).
- The `users` row is created by the `users.store` mutation from the **verified** JWT claims: subject, email and given name. The client cannot choose its identity or its role.
- The signed-in layout calls `auth.protect()`, which redirects visitors who are not signed in. That is for UX only. Every Convex function authorizes the caller on its own.

## Authorization

- `convex/lib/functions.ts` is the only place that turns `ctx.auth` into a `viewer`. Public functions use `userQuery` / `userMutation` / `adminQuery` / `adminMutation`. Only two functions are open to anyone, and both are reviewed: `tools.listPublic` and `users.me`, which returns only the caller's own profile.
- Resource rules live in `convex/lib/access.ts`:
  - `canManageTool`: the owner, or an admin for removal.
  - `assertCanEditTool`: the owner only. Admins moderate listings but do not rewrite them.
  - `loanPartyOf`: is the viewer the lender, the borrower, or neither?
- Loan transitions are one table (`convex/model/loanRules.ts`). The action, the party and the current state must all match. Anything not in the table is rejected.
- Internal functions (`internalQuery`, `internalMutation`, `internalAction`) are not reachable from the browser. Only the scheduler and the signed HTTP routes can call them.

## Integration security (Convex ↔ n8n)

- **Both directions are signed** with HMAC-SHA256 over `"<timestamp>.<raw body>"`, using one shared secret (`LENDLOOP_WEBHOOK_SECRET`).
  - Convex verifies with `crypto.subtle.verify`, which compares in constant time.
  - n8n verifies with `crypto.timingSafeEqual`, over the raw request bytes, not re-serialized JSON.
- **Replay window:** a request is rejected when its timestamp is more than 300 s from the server clock. Inside that window, a replay is harmless because write-backs are idempotent:
  - Reminders are keyed on `reminder:<loanId>:<date>`.
  - Failure reports are keyed on the n8n execution id.
- **Input validation:** each HTTP route checks body size (64 KB) before it parses anything. It verifies the signature, then validates the body with Zod. Loan ids from n8n go through `ctx.db.normalizeId` before use.
- **Responses** to unsigned or invalid requests say only `invalid_signature`. The reason is logged on the server.

## Secrets

| Secret              | Lives in                                   | Never in                                             |
| ------------------- | ------------------------------------------ | ---------------------------------------------------- |
| Webhook HMAC secret | `.env` → n8n `$env`. Convex deployment env | Code, workflow JSON, the browser bundle              |
| Clerk secret key    | `.env.local` (Next.js server)              | The browser bundle (only `NEXT_PUBLIC_*` is shipped) |
| Convex admin key    | `.env.local` (CLI only)                    | The app runtime                                      |
| n8n encryption key  | `.env`                                     | Workflow JSON                                        |

`n8n/export.sh` fails if an export contains an inline `password` / `secret` / `token` / `apiKey` value. The SMTP credential is referenced by id, and Mailpit needs no password.

## Data minimization

| Boundary                    | What crosses                                                                                               | What deliberately doesn't                          |
| --------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Public landing page         | Tool name, category                                                                                        | Owner, condition, description, availability        |
| Signed-in browse            | Tool details, the owner's **first name**, Trusted Lender badge, availability                               | Owner email, other loans                           |
| Loan views (parties only)   | First names, dates, status, the requester's message, automation activity                                   | Emails                                             |
| Admin views                 | Also emails (needed for moderation)                                                                        | Nothing more                                       |
| Convex → n8n (notification) | Event id and type, recipient email and first name, counterparty first name, tool name, dates, link         | User ids, descriptions, messages                   |
| Convex → n8n (overdue)      | Loan id, reminder key, borrower email and first name, lender first name, tool name, end date, days overdue | Everything else                                    |
| n8n execution history       | Failed runs only, deleted after 7 days                                                                     | Successful runs (`saveDataSuccessExecution: none`) |

The `users` table stores only the Clerk subject, email, first name, role and the trusted flag.

## Input and output hygiene

- Text is trimmed, collapsed and length-bounded on the server. Control characters are rejected (`convex/lib/text.ts`).
- Dates must be real ISO dates. Ranges are checked on the server: not in the past, at most 30 days long, at most 90 days ahead, and no overlap with an approved loan.
- React escapes all rendered text, and the app uses no `dangerouslySetInnerHTML`. The external link to n8n uses `rel="noopener noreferrer"`.
- Error messages shown to users come from `ConvexError` and are written to leak nothing, for example "Loan not found." rather than "That loan belongs to someone else."

## Known gaps (accepted for a take-home)

- No rate limiting on mutations or HTTP routes (`docs/production.md`).
- Delivery is at-least-once. A response lost after n8n sent the email can lead to a duplicate email.
- A user who is removed from `ADMIN_EMAILS` loses the admin role at their next sign-in, not at once.
- No CSP headers are configured yet.
