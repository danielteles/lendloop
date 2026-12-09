import { auth } from "@clerk/nextjs/server";
import type { ReactNode } from "react";
import { AppShell } from "@/features/session/AppShell";

export default async function SignedInLayout({ children }: { children: ReactNode }) {
  // Redirects signed-out visitors to sign-in. Convex still authorizes every read and write.
  await auth.protect();
  return <AppShell>{children}</AppShell>;
}
