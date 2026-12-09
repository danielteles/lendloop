# Running LendLoop in production: what I'd change

The take-home runs everything on one machine. For real users, I would change the following, roughly in priority order.

## Infrastructure

- **Managed Convex** (Convex Cloud) with separate `dev` / `preview` / `prod` deployments, deployed from CI with `npx convex deploy`. Or self-host on ECS/Fargate with Postgres and S3 storage backends if data residency requires it.
- **n8n:** n8n Cloud, or self-hosted in queue mode (main + workers + Redis + Postgres) behind TLS. Keep n8n on a private network and expose only the webhook path through an API gateway or reverse proxy.
- **Next.js** on Vercel, or on AWS (Amplify / OpenNext on Lambda + CloudFront).
- Pin container images by digest, and update them through Renovate.

## Email

- Replace Mailpit with SES / Postmark / Resend.
  - Set up SPF, DKIM and DMARC on a dedicated sending subdomain.
  - Handle bounces and complaints, and add an unsubscribe link for reminders.
- Let each user choose their notification channel and opt out.

## Reliability

- **Exactly-once-ish notifications:** dedupe in n8n on the `idempotency-key` header (the event id). Use a Redis or Postgres "seen" table, or the provider's idempotency key, so a lost response can't send a duplicate email.
- Use Convex's workpool or action-retrier component instead of the hand-rolled backoff, and add a dead-letter view with a "retry" button for failed events.
- Run the overdue job in the lender's local timezone, not at 09:00 UTC for everyone.
- Alerting:
  - Page someone when `automationFailures` grows, or when a notification has been `failed` or `pending` for more than 15 minutes.
  - Add a heartbeat check: alert if the daily reminder run did not happen.

## Security

- **Secret rotation:** accept a list of HMAC secrets (current and previous) and send a key id header, so a secret can be rotated without downtime. Keep secrets in AWS Secrets Manager / SSM or n8n external secrets, not in env files on disk.
- **Rate limiting:**
  - On mutations, with the Convex rate-limiter component: requests per user per hour, listings per day.
  - On the HTTP routes, at the gateway.
- **Headers:** a strict nonce-based CSP, HSTS, `frame-ancestors 'none'`, and `Referrer-Policy`.
- **User lifecycle:** a Clerk webhook (signed with Svix) syncs profile changes and deletions. Account deletion removes or anonymizes the user's rows. That is a GDPR right-to-erasure path.
- **Role management:** move admin roles out of an env allowlist into Clerk organization roles or an audited admin UI. Log every admin action (removals, trust changes) to an append-only audit table.
- Abuse handling: report a listing, block a user, and a moderation queue.

## Observability

- Sentry for frontend and Convex errors, with release tags and source maps. The error boundaries are already in place.
- Structured logs (JSON) shipped to Datadog. Convex log streams. n8n execution metrics.
- Dashboards: notification delivery latency and failure rate, reminder sends per day, active loans.

## Data and privacy

- A written retention policy:
  - Prune `automationEvents` older than 12 months.
  - Purge removed tools and their loans after 24 months.
  - Keep n8n executions at most 7 days, as today.
- Backups: Convex snapshot exports to an encrypted S3 bucket, with a tested restore.
- A DPA with each processor (Clerk, the email provider, n8n Cloud). Document what personal data each one receives. The table in `docs/security.md` is the starting point.

## Product and UX

- Pagination for browse and admin lists (`usePaginatedQuery`), plus search.
- In-app messaging between lender and borrower instead of "coordinate directly".
- Calendar view of a tool's bookings, and a request-extension flow for overdue loans.
- Accessibility audit (axe) and Playwright end-to-end tests for the main flows in CI.
