import { z } from "zod";

// NEXT_PUBLIC_* must be referenced literally so Next.js can inline them.
const clientEnvSchema = z.object({
  convexUrl: z.url({ error: "NEXT_PUBLIC_CONVEX_URL must be a URL (see .env.local.example)" }),
});

export const clientEnv = clientEnvSchema.parse({
  convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL,
});
