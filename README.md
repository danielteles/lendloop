# LendLoop

> Borrow what you need. Lend what you don't.

LendLoop is a tool-lending board for one neighborhood. Neighbors list tools they rarely use. Other neighbors ask to borrow them for a date range. Lenders approve or decline, then mark each loan returned. n8n handles the emails: one for each change to a request, and a daily reminder for overdue loans.

**Stack:** Next.js 15 (App Router) · Clerk · Convex (self-hosted) · n8n · TypeScript (strict) · Tailwind · Vitest

- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Architecture](#architecture)
- [Roles and access control](#roles-and-access-control)
- [Automations (n8n)](#automations-n8n)
- [Security and data minimization](#security-and-data-minimization) (full detail in [`docs/security.md`](docs/security.md))
- [Running this in production](docs/production.md)
- [Tests](#tests) · [Project layout](#project-layout) · [Decision records](docs/adr)

---

## Quick start

**Prerequisites:** Docker, Node 20+, pnpm (`corepack enable`), and a free [Clerk](https://clerk.com) application.

### 1. Clerk (about 2 minutes)

1. Create an application in the Clerk dashboard. Turn on email sign-in, Google sign-in, or both.
2. Open **Integrations → Convex** and activate it. Copy the **Frontend API URL** (for example, `https://your-app.clerk.accounts.dev`). This value is the JWT issuer domain.
3. Open **Configure → Sessions → Customize session token** and add the claims Convex reads. LendLoop needs the email to send notifications, and Clerk's default token leaves it out:
   ```json
   {
     "email": "{{user.primary_email_address}}",
     "given_name": "{{user.first_name}}",
     "name": "{{user.full_name}}"
   }
   ```
4. Open **API keys** and keep the publishable key and the secret key ready.

### 2. Bootstrap the local stack

```bash
pnpm install
pnpm bootstrap      # asks for the Clerk issuer domain and the admin email(s)
```

`scripts/bootstrap.sh` does these steps:

- It generates `.env` with three secrets: the Convex instance secret, the n8n encryption key, and the shared webhook secret.
- It starts Convex, the Convex dashboard, n8n, and Mailpit.
- It creates a Convex admin key and writes it to `.env.local`.
- It sets the Convex environment variables and deploys the functions.
- It imports the n8n workflows and their credential, then publishes them.

It is safe to run again.

### 3. Run the app

Add the Clerk keys to `.env.local`, then:

```bash
pnpm seed           # optional: 3 demo neighbors, 6 tools, 1 overdue loan
pnpm dev            # http://localhost:3000
```

| Service          | URL                   | Notes                                        |
| ---------------- | --------------------- | -------------------------------------------- |
| App              | http://localhost:3000 |                                              |
| Mailpit (inbox)  | http://localhost:8025 | Every email the workflows send lands here    |
| n8n              | http://localhost:5678 | Create the owner account on your first visit |
| Convex dashboard | http://localhost:6791 | Log in with `CONVEX_SELF_HOSTED_ADMIN_KEY`   |

**Try the full loop:**

1. Sign in with two accounts, for example a normal window and a private window.
2. List a tool with one account and request it with the other. Mailpit receives the "wants to borrow" email.
3. Approve the request. The borrower gets an email.
4. For reminders, run `pnpm seed` to create an overdue loan. In n8n, open **LendLoop · Overdue reminders** and click **Test workflow**. The reminder email arrives and the loan card shows "Sent overdue reminder · just now".

If you change Convex functions while you work, run `pnpm dev:convex` next to `pnpm dev`.

---

## Environment variables

Nothing secret is committed. `.env` and `.env.local` are gitignored. The `*.example` files list every variable.

| Where                                    | Variable                                                 | Purpose                                                                |
| ---------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------- |
| `.env` (docker compose)                  | `CONVEX_INSTANCE_SECRET`                                 | Self-hosted Convex instance secret                                     |
|                                          | `N8N_ENCRYPTION_KEY`                                     | Encrypts credentials stored in n8n                                     |
|                                          | `LENDLOOP_WEBHOOK_SECRET`                                | Shared HMAC secret for Convex ↔ n8n. n8n reads it through `$env`       |
| `.env.local` (Next.js, Convex CLI)       | `NEXT_PUBLIC_CONVEX_URL`                                 | Convex API URL used by the browser                                     |
|                                          | `CONVEX_SELF_HOSTED_URL`, `CONVEX_SELF_HOSTED_ADMIN_KEY` | Deploy target and credentials for the Convex CLI                       |
|                                          | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`  | Clerk                                                                  |
| Convex deployment (`npx convex env set`) | `CLERK_JWT_ISSUER_DOMAIN`                                | Lets Convex verify Clerk JWTs                                          |
|                                          | `LENDLOOP_WEBHOOK_SECRET`                                | Same value as in `.env`                                                |
|                                          | `N8N_NOTIFY_WEBHOOK_URL`                                 | n8n webhook that receives loan events                                  |
|                                          | `APP_URL`                                                | Base URL for links in emails                                           |
|                                          | `ADMIN_EMAILS`                                           | Comma-separated allowlist. These users get the `admin` role at sign-in |

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js app<br/>React client components]
  end
  Clerk[(Clerk)]
  subgraph Convex[Convex: self-hosted]
    Q[queries / mutations<br/>userQuery · adminMutation …]
    DB[(tables)]
    OUT[outbox:<br/>automationEvents + scheduler]
    ACT[deliverNotification<br/>internal action]
    HTTP[HTTP routes<br/>/automation/*]
  end
  subgraph n8n
    W1[Loan notifications<br/>webhook]
    W2[Overdue reminders<br/>daily schedule]
    W3[Error handler]
  end
  Mail[(Mailpit / SMTP)]

  UI -- sign in --> Clerk
  UI -- JWT + realtime queries --> Q
  Q --> DB
  Q -- same transaction --> OUT
  OUT --> ACT
  ACT -- HMAC-signed POST --> W1
  W1 --> Mail
  W2 -- signed POST: overdue loans --> HTTP
  W2 --> Mail
  W2 -- signed POST: idempotent write-back --> HTTP
  W1 & W2 -. on failure .-> W3
  W3 -- signed POST: failure report --> HTTP
  HTTP --> DB
```

**Main design choices** (each has an ADR in [`docs/adr`](docs/adr)):

- **Convex is the only backend.** Business rules, authorization and integration endpoints all live in `convex/`. Next.js renders UI. The one server-side data read is the public landing page.
- **Pure domain core.** `convex/model/` holds the loan state machine, the date-range rules and the ubiquitous language. It does not import Convex or React, and it is unit-tested directly.
- **Transactional outbox.** A mutation that changes a loan also inserts an `automationEvents` row and schedules delivery. Both happen in the same transaction, so an email goes out if and only if the change commits.
- **Self-hosted Convex in Docker** ([ADR 0002](docs/adr/0002-self-hosted-convex.md)). Convex and n8n share one Docker network, so each can call the other without a tunnel. Reviewers can run everything locally.

Data model (`convex/schema.ts`): `users`, `tools` (soft-deleted), `loans` (`pending → approved → returned`, or `declined` / `cancelled`), `automationEvents` (notification and reminder log for each loan, which powers the activity feed), and `automationFailures` (reports from the n8n error workflow).

---

## Roles and access control

Access control is enforced **in Convex functions**. The UI only hides buttons. Every public function is built from one of these wrappers in `convex/lib/functions.ts`:

| Wrapper                        | Requires                                                                                                                    |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `query` (plain)                | Nothing. Only `tools.listPublic` and `users.me` use it, and they return name and category only, or the caller's own profile |
| `userQuery` / `userMutation`   | A valid Clerk JWT **and** a provisioned user row. Injects `ctx.viewer`                                                      |
| `adminQuery` / `adminMutation` | The same, plus `viewer.role === "admin"`                                                                                    |

Resource checks sit on top of the role checks:

| Action                                                       | user                  | admin                                                                  |
| ------------------------------------------------------------ | --------------------- | ---------------------------------------------------------------------- |
| Create a listing                                             | ✓                     | ✓                                                                      |
| Edit a listing                                               | own only              | own only                                                               |
| Remove a listing                                             | own only              | **any** (pending requests are auto-declined and borrowers are emailed) |
| Request to borrow                                            | not own tools         | not own tools                                                          |
| Approve / decline / mark returned                            | lender of that loan   | lender of that loan                                                    |
| Cancel a request                                             | borrower of that loan | borrower of that loan                                                  |
| View all loans, mark a Trusted Lender, see automation health | ✗                     | ✓                                                                      |

Loan transitions come from one table in `convex/model/loanRules.ts`. If a user who is not a party to a loan tries to act on it, they get `NOT_FOUND` rather than `FORBIDDEN`, so loan ids cannot be probed. Roles come from `ADMIN_EMAILS`, checked against the email in the verified JWT. The client never sets a role. `convex/rbac.test.ts` covers these rules.

---

## Automations (n8n)

The workflows are exported in [`n8n/workflows/`](n8n/workflows). `./n8n/setup.sh` imports them, and `./n8n/export.sh` exports them again after you edit them in the n8n editor. The export script refuses to write a file that contains an inline secret.

### 1. Loan notifications (`loan-notifications.json`)

`Webhook (raw body) → Verify signature → valid? → Compose email → Send email → 200`, and `→ 401` when the signature is invalid.

- Convex sends: the event id and type, the recipient's email and first name, the counterparty's first name, the tool name, the dates, and a link. That is all the email needs. It sends no user ids, descriptions or messages.
- The signature is checked over the **raw bytes** of the body, with a constant-time compare and a 5-minute timestamp window.
- Reliability: the email node retries twice. On any non-2xx response, Convex retries with backoff (5 s, 30 s, 2 min, 10 min), then marks the event `failed`, which shows on the admin page. The Convex request timeout (30 s) is longer than the workflow's retry budget, so Convex never gives up on a call that n8n is still finishing. Delivery is at-least-once. Each event carries an `idempotency-key` header.

### 2. Overdue reminders (`overdue-reminders.json`)

`Schedule (daily 09:00 UTC) | Run now → sign → POST /automation/overdue-loans → one item per loan → compose → send → sign → POST /automation/reminders`

- Convex returns only approved loans past their end date that have **not** had a reminder today.
- Each write-back carries `reminderKey = reminder:<loanId>:<date>`. Convex upserts on that key and returns `created`, `updated` or `duplicate`, so retries and same-day re-runs never create a second record or send a second email.
- A failed send goes out on the email node's error output and is written back as `status: "failed"`. It shows in the loan activity, and the loan is picked up again on the next run.

### 3. Error handler (`error-handler.json`)

The two workflows above set this as their error workflow. It posts a signed failure report to `/automation/failures` (deduplicated by execution id) and emails `ops@lendloop.local`. Failures appear under **Admin → Automation health**, with a link to the n8n execution. No run fails silently.

### Signing scheme (both directions)

```
x-lendloop-timestamp: <unix seconds>
x-lendloop-signature: sha256=<hex HMAC-SHA256(secret, "<timestamp>.<raw body>")>
```

Convex verifies with `crypto.subtle.verify`, which compares in constant time. n8n verifies with `crypto.timingSafeEqual`. Both reject timestamps more than 5 minutes off.

---

## Security and data minimization

The summary is below. [`docs/security.md`](docs/security.md) has the full reasoning.

- **Authorization on the server.** Every read and write passes through the role wrappers and the resource checks. Tests cover the negative cases.
- **Least data at every boundary:**
  - The public page receives only `{ name, category }`.
  - Signed-in views show other users' **first names only**. Emails are visible to admins only.
  - n8n receives only the fields each email needs.
  - n8n does not keep successful executions, because they would hold email addresses. It keeps failed executions for 7 days.
- **Signed, replay-limited, idempotent integration** in both directions. Bodies are size-limited (64 KB) and schema-validated with Zod before they reach a handler.
- **Secrets** live only in env files (gitignored), Convex env vars and n8n `$env`. Exported workflow JSON references the SMTP credential by id.
- **Input hygiene:** text is trimmed, length-bounded and free of control characters. React escapes all output, and the app uses no `dangerouslySetInnerHTML`. Date ranges are validated on the server.
- **Error messages** shown to users come from `ConvexError` codes and never contain other users' data.

---

## Tests

```bash
pnpm test        # Vitest: domain rules, HMAC signing, RBAC + loan flows (convex-test), React components (RTL)
pnpm typecheck   # strict tsc for the app and the Convex functions
pnpm lint        # typescript-eslint strict-type-checked, React hooks, Next.js rules
```

The end-to-end paths were checked by hand against the running stack:

- Signed and unsigned requests to both sides.
- Email delivery through Mailpit.
- Idempotent reminder re-runs.
- An SMTP outage: Mailpit stopped, then the error workflow's report and Convex's retry recovering the email.

---

## Project layout

```
convex/
  model/           pure domain: vocabulary, loan state machine, date rules (+ tests)
  lib/             functions.ts (RBAC wrappers), access.ts, signature.ts, outbox.ts, views.ts, env.ts
  users.ts tools.ts loans.ts admin.ts      public API
  automation.ts http.ts                     n8n integration (internal functions + signed HTTP routes)
  schema.ts seed.ts rbac.test.ts
src/
  app/             routes: / (public) and (app)/{tools,listings,requests,incoming,admin}
  features/        tools · loans · admin · session (feature-first; each exposes an index.ts, enforced by lint)
  shared/          ui primitives, Convex provider, env, error/date helpers
n8n/
  workflows/*.json setup.sh export.sh
docs/              security.md · production.md · adr/
docker-compose.yml scripts/bootstrap.sh
```

---

## What I'd change for production

See [`docs/production.md`](docs/production.md). In short:

- Managed Convex and n8n with separate environments.
- A real email provider with SPF, DKIM and DMARC.
- Rotate the HMAC secret by accepting several keys at once.
- Sentry and Datadog with alerts on `automationFailures`.
- A Clerk webhook to sync user profiles and deletions.
- Rate limits, CSP headers, and a data-retention policy.
