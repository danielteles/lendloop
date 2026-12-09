/**
 * Convex deployment env vars (`npx convex env set NAME value`). Read lazily so a missing
 * optional integration (n8n) fails loudly only in the function that needs it.
 */
type EnvName = "LENDLOOP_WEBHOOK_SECRET" | "N8N_NOTIFY_WEBHOOK_URL" | "APP_URL" | "ADMIN_EMAILS";

export function readEnv(name: EnvName): string | undefined {
  const value = process.env[name]?.trim();
  return value === "" ? undefined : value;
}

export function requireEnv(name: EnvName): string {
  const value = readEnv(name);
  if (value === undefined) throw new Error(`Missing Convex env var ${name}`);
  return value;
}

export function isAdminEmail(email: string): boolean {
  const allowlist = (readEnv("ADMIN_EMAILS") ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry !== "");
  return allowlist.includes(email.trim().toLowerCase());
}
