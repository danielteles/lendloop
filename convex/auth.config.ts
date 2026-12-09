import type { AuthConfig } from "convex/server";

const domain = process.env.CLERK_JWT_ISSUER_DOMAIN;
if (domain === undefined || domain === "") {
  throw new Error("Set CLERK_JWT_ISSUER_DOMAIN with `npx convex env set` (see README)");
}

export default {
  providers: [{ domain, applicationID: "convex" }],
} satisfies AuthConfig;
