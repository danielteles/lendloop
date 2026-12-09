import type { Metadata } from "next";
import { MyRequests } from "@/features/loans/MyRequests";
import { ErrorBoundary } from "@/shared/ui/ErrorBoundary";
import { PageHeader } from "@/shared/ui/States";

export const metadata: Metadata = { title: "My requests · LendLoop" };

export default function RequestsPage() {
  return (
    <>
      <PageHeader title="My requests" description="Things you've asked to borrow." />
      <ErrorBoundary>
        <MyRequests />
      </ErrorBoundary>
    </>
  );
}
