"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "@convex/_generated/api";

export type SessionStatus = "loading" | "ready" | "error";

/**
 * Provisions the Convex user row from the Clerk identity after sign-in. The effect syncs
 * with an external system (the backend), and `me` flips to non-null reactively when done.
 */
export function useEnsureUser(): SessionStatus {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");
  const store = useMutation(api.users.store);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let isCurrent = true;
    store({}).catch((error: unknown) => {
      console.error("Failed to provision user", error);
      if (isCurrent) setHasFailed(true);
    });
    return () => {
      isCurrent = false;
    };
  }, [isAuthenticated, store]);

  if (hasFailed) return "error";
  if (isLoading || !isAuthenticated || me == null) return "loading";
  return "ready";
}
