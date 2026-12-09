#!/usr/bin/env sh
# Imports LendLoop's n8n credential and workflows, then publishes them.
# Run from the repo root after `docker compose up -d`:   ./n8n/setup.sh
set -eu

# The n8n CLI starts its own task broker; keep it off the running instance's port.
n8n_cli() { docker compose exec -T -e N8N_RUNNERS_BROKER_PORT=5690 n8n n8n "$@"; }

echo "→ SMTP credential (Mailpit: no auth, so nothing secret here)"
docker compose exec -T n8n sh -c 'cat > /tmp/lendloop-credentials.json' <<'JSON'
[{ "id": "LendLoopSmtp0001", "name": "Mailpit SMTP", "type": "smtp",
   "data": { "host": "mailpit", "port": 1025, "secure": false, "disableStartTls": true, "user": "", "password": "" } }]
JSON
n8n_cli import:credentials --input=/tmp/lendloop-credentials.json
docker compose exec -T n8n rm -f /tmp/lendloop-credentials.json

echo "→ Workflows"
n8n_cli import:workflow --separate --input=/workflows

for id in LendLoopErrors01 LendLoopNotify01 LendLoopRemind01; do
  n8n_cli publish:workflow --id="$id"
done

echo "→ Restarting n8n so published workflows register their triggers"
docker compose restart n8n >/dev/null
echo "Done. Editor: http://localhost:5678  ·  Inbox: http://localhost:8025"
