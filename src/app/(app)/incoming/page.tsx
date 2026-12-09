import type { Metadata } from "next";
import { IncomingRequests } from "@/features/loans/IncomingRequests";
import { ErrorBoundary } from "@/shared/ui/ErrorBoundary";
import { PageHeader } from "@/shared/ui/States";

export const metadata: Metadata = { title: "Incoming requests · LendLoop" };

export default function IncomingPage() {
  return (
    <>
      <PageHeader
        title="Incoming requests"
        description="Neighbors who want to borrow your tools."
      />
      <ErrorBoundary>
        <IncomingRequests />
      </ErrorBoundary>
    </>
  );
}
