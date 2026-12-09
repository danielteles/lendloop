"use client";

import { useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { LoanList } from "./LoanList";

export function IncomingRequests() {
  const loans = useQuery(api.loans.incoming);
  return (
    <LoanList
      loans={loans}
      perspective="lender"
      emptyTitle="No requests for your tools yet"
      emptyHint="When a neighbor asks to borrow something, it shows up here."
    />
  );
}
