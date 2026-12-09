"use client";

import { UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { api } from "@convex/_generated/api";
import { ErrorText, LoadingBlock } from "@/shared/ui/States";
import { NavLink } from "./NavLink";
import { useEnsureUser } from "./useEnsureUser";

export function AppShell({ children }: { children: ReactNode }) {
  const status = useEnsureUser();
  return (
    <div className="min-h-dvh bg-stone-50">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3">
          <Link href="/tools" className="font-semibold tracking-tight text-stone-900">
            Lend<span className="text-emerald-700">Loop</span>
          </Link>
          {status === "ready" ? <MainNav /> : <div className="flex-1" />}
          <UserButton />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        {status === "loading" ? <LoadingBlock label="Setting up your account…" /> : null}
        {status === "error" ? (
          <ErrorText>We couldn&apos;t set up your account. Refresh to try again.</ErrorText>
        ) : null}
        {status === "ready" ? children : null}
      </main>
    </div>
  );
}

function MainNav() {
  const me = useQuery(api.users.me);
  return (
    <nav aria-label="Main" className="-mx-1 flex flex-1 gap-1 overflow-x-auto px-1">
      <NavLink href="/tools">Browse</NavLink>
      <NavLink href="/listings">My listings</NavLink>
      <NavLink href="/requests">My requests</NavLink>
      <NavLink href="/incoming">Incoming</NavLink>
      {me?.role === "admin" ? <NavLink href="/admin">Admin</NavLink> : null}
    </nav>
  );
}
