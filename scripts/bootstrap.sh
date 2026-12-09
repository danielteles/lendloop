#!/usr/bin/env bash
# One-time local setup: secrets, containers, Convex deployment, n8n workflows.
# Safe to re-run: existing .env files and secrets are kept.
set -euo pipefail
cd "$(dirname "$0")/.."

say() { printf '\n\033[1m→ %s\033[0m\n' "$1"; }
secret() { openssl rand -hex 32; }
env_value() { grep -E "^$1=" "$2" 2>/dev/null | cut -d= -f2- || true; }

say "Secrets (.env)"
if [[ ! -f .env ]]; then
  {
    echo "CONVEX_INSTANCE_SECRET=$(secret)"
    echo "N8N_ENCRYPTION_KEY=$(secret)"
    echo "LENDLOOP_WEBHOOK_SECRET=$(secret)"
  } > .env
  echo "Generated .env"
else
  echo ".env exists, keeping it"
fi

say "Containers (Convex, dashboard, n8n, Mailpit)"
docker compose up -d --wait convex mailpit
docker compose up -d

say "Convex admin key (.env.local)"
[[ -f .env.local ]] || cp .env.local.example .env.local
if [[ -z "$(env_value CONVEX_SELF_HOSTED_ADMIN_KEY .env.local)" ]]; then
  key=$(docker compose exec -T convex ./generate_admin_key.sh | tail -1)
  sed -i.bak "s|^CONVEX_SELF_HOSTED_ADMIN_KEY=.*|CONVEX_SELF_HOSTED_ADMIN_KEY=${key}|" .env.local && rm .env.local.bak
  echo "Wrote admin key"
fi

say "Convex environment"
clerk_domain="${CLERK_JWT_ISSUER_DOMAIN:-}"
if [[ -z "$clerk_domain" ]]; then
  read -r -p "Clerk JWT issuer domain (e.g. https://your-app.clerk.accounts.dev): " clerk_domain
fi
admin_emails="${ADMIN_EMAILS:-}"
if [[ -z "$admin_emails" ]]; then
  read -r -p "Admin email(s), comma-separated (blank for none): " admin_emails
fi
pnpm exec convex env set CLERK_JWT_ISSUER_DOMAIN "$clerk_domain"
pnpm exec convex env set LENDLOOP_WEBHOOK_SECRET "$(env_value LENDLOOP_WEBHOOK_SECRET .env)"
pnpm exec convex env set N8N_NOTIFY_WEBHOOK_URL "http://n8n:5678/webhook/lendloop/loan-events"
pnpm exec convex env set APP_URL "http://localhost:3000"
[[ -n "$admin_emails" ]] && pnpm exec convex env set ADMIN_EMAILS "$admin_emails"

say "Deploying Convex functions"
pnpm exec convex dev --once

say "n8n workflows"
./n8n/setup.sh

cat <<'DONE'

Done. Next:
  1. Put your Clerk keys in .env.local (NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY)
  2. pnpm seed        # optional demo data (emails land in Mailpit)
  3. pnpm dev         # http://localhost:3000

  Mailpit inbox      http://localhost:8025
  n8n editor         http://localhost:5678   (create the owner account on first visit)
  Convex dashboard   http://localhost:6791   (log in with the admin key from .env.local)
DONE
