"use client";

import { useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { LoanStatus } from "@convex/model/domain";
import { useMutationAction } from "@/shared/lib/useMutationAction";
import { Button } from "@/shared/ui/Button";
import { ErrorText } from "@/shared/ui/States";

export type LoanPerspective = "borrower" | "lender" | "admin";

/** Buttons mirror the backend state machine; the backend is still the one that decides. */
export function LoanActions({
  loanId,
  status,
  perspective,
}: {
  loanId: Id<"loans">;
  status: LoanStatus;
  perspective: LoanPerspective;
}) {
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const cancel = useMutation(api.loans.cancel);
  const markReturned = useMutation(api.loans.markReturned);
  const { run, isPending, error } = useMutationAction();

  const buttons =
    perspective === "lender" && status === "pending" ? (
      <>
        <Button
          disabled={isPending}
          onClick={() => {
            run(() => approve({ loanId }));
          }}
        >
          Approve
        </Button>
        <Button
          variant="secondary"
          disabled={isPending}
          onClick={() => {
            run(() => decline({ loanId }));
          }}
        >
          Decline
        </Button>
      </>
    ) : perspective === "lender" && status === "approved" ? (
      <Button
        variant="secondary"
        disabled={isPending}
        onClick={() => {
          run(() => markReturned({ loanId }));
        }}
      >
        Mark returned
      </Button>
    ) : perspective === "borrower" && status === "pending" ? (
      <Button
        variant="ghost"
        disabled={isPending}
        onClick={() => {
          run(() => cancel({ loanId }));
        }}
      >
        Cancel request
      </Button>
    ) : null;

  if (buttons === null) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {buttons}
      {error === undefined ? null : <ErrorText>{error}</ErrorText>}
    </div>
  );
}
