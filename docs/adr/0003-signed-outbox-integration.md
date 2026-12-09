# 0003: Transactional outbox + HMAC-signed, idempotent integration with n8n

**Status:** accepted

## Context

Notifications must fire when a request is created or changes status. Reminders must be written back without duplicates. Failures must never be silent. Both directions cross a network boundary.

## Decision

- **Outbox:** a mutation that changes a loan also inserts an `automationEvents` row and schedules `deliverNotification`, in the same transaction. If the mutation rolls back, nothing is sent.
- **Delivery:** an internal action signs and POSTs to n8n with a 30 s timeout. Non-2xx responses are retried with backoff (5 s / 30 s / 2 min / 10 min), then marked `failed`, which shows on the admin page.
- **Signing:** HMAC-SHA256 over `"<timestamp>.<raw body>"` in both directions, with a 5-minute window. Convex and n8n verify in constant time.
- **Idempotency:** reminders are keyed on `reminder:<loanId>:<date>`, and failure reports on the n8n execution id. Convex upserts on these keys. The overdue query excludes loans already reminded today.
- **Error workflow:** both workflows route failures to an error handler. It reports to Convex and emails ops.

## Consequences

- Delivery is at-least-once. A response lost after a successful send can duplicate an email. In production, dedupe on the `idempotency-key` header.
- The activity feed on each loan ("Sent overdue reminder · 2 days ago") comes from the same `automationEvents` table, so what users see matches what happened.
