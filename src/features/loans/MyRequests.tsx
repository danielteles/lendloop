"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@convex/_generated/api";
import { LoanList } from "./LoanList";

export function MyRequests() {
  const loans = useQuery(api.loans.myRequests);
  return (
    <LoanList
      loans={loans}
      perspective="borrower"
      emptyTitle="You haven't asked to borrow anything yet"
      emptyHint={
        <Link href="/tools" className="font-medium text-emerald-700 underline">
          Browse what neighbors are lending
        </Link>
      }
    />
  );
}
