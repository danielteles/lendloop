"use client";

import { useState, useTransition } from "react";
import { errorMessage } from "./errors";

/** Runs a mutation as a transition and keeps its pending and error state. */
export function useMutationAction() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | undefined>(undefined);

  function run(mutate: () => Promise<unknown>, onSuccess?: () => void): void {
    setError(undefined);
    startTransition(async () => {
      try {
        await mutate();
        onSuccess?.();
      } catch (caught: unknown) {
        setError(errorMessage(caught));
      }
    });
  }

  return { run, isPending, error } as const;
}
