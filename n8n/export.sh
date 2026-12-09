#!/usr/bin/env sh
# Exports the LendLoop workflows from the running n8n back into n8n/workflows/.
# Credentials are referenced by id only; secrets come from $env, so the JSON is safe to commit.
set -eu
for pair in LendLoopNotify01:loan-notifications LendLoopRemind01:overdue-reminders LendLoopErrors01:error-handler; do
  id=${pair%%:*}; file=${pair#*:}
  docker compose exec -T -e N8N_RUNNERS_BROKER_PORT=5690 n8n \
    n8n export:workflow --id="$id" --pretty --output="/tmp/$file.json" >/dev/null
  docker compose cp "n8n:/tmp/$file.json" "n8n/workflows/$file.json" >/dev/null
  echo "exported $file.json"
done
if grep -rniE '"(password|secret|apiKey|token)"\s*:\s*"[^"]+' n8n/workflows; then
  echo "Refusing: a workflow export contains an inline secret." >&2; exit 1
fi
