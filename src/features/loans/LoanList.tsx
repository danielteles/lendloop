import type { ReactNode } from "react";
import { EmptyState, LoadingBlock } from "@/shared/ui/States";
import { LoanCard, type LoanSummary } from "./LoanCard";
import type { LoanPerspective } from "./LoanActions";

type LoanListProps = {
  loans: readonly LoanSummary[] | undefined;
  perspective: LoanPerspective;
  emptyTitle: string;
  emptyHint?: ReactNode;
};

export function LoanList({ loans, perspective, emptyTitle, emptyHint }: LoanListProps) {
  if (loans === undefined) return <LoadingBlock />;
  if (loans.length === 0) return <EmptyState title={emptyTitle}>{emptyHint}</EmptyState>;
  return (
    <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
      {loans.map((loan) => (
        <LoanCard key={loan._id} loan={loan} perspective={perspective} />
      ))}
    </ul>
  );
}
