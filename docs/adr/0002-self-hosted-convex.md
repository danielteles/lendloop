# 0002: Self-host Convex in docker-compose for local development

**Status:** accepted

## Context

Convex calls n8n's webhook, and n8n calls Convex's HTTP routes. A Convex Cloud dev deployment cannot reach `localhost:5678`. That would need a tunnel (ngrok / cloudflared) and extra steps for every reviewer.

## Options

1. Convex Cloud + tunnel to the local n8n.
2. Convex Cloud + n8n Cloud.
3. Self-hosted Convex in the same docker-compose network as n8n and Mailpit.

## Decision

Option 3. `docker compose up` gives Convex (`:3210` API, `:3211` HTTP actions), its dashboard, n8n and Mailpit. They reach each other by service name (`http://n8n:5678`, `http://convex:3211`).

## Consequences

- One command brings up everything except Clerk. No third-party accounts are needed besides Clerk.
- Production would use Convex Cloud (see `docs/production.md`). The application code doesn't change. Only the URLs and deploy keys do.
