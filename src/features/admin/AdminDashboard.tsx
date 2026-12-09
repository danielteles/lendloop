"use client";

import { useQuery } from "convex/react";
import type { ReactNode } from "react";
import { api } from "@convex/_generated/api";
import { ErrorBoundary } from "@/shared/ui/ErrorBoundary";
import { EmptyState, PageHeader } from "@/shared/ui/States";
import { LoanList } from "../loans/LoanList";
import { AutomationHealth } from "./AutomationHealth";
import { NeighborsTable } from "./NeighborsTable";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-stone-900">{title}</h2>
      <ErrorBoundary>{children}</ErrorBoundary>
    </section>
  );
}

function AllLoans() {
  const loans = useQuery(api.loans.listAll);
  return <LoanList loans={loans} perspective="admin" emptyTitle="No loans yet" />;
}

export function AdminDashboard() {
  const me = useQuery(api.users.me);
  // The backend rejects non-admins anyway; this only avoids rendering a page of errors.
  if (me !== undefined && me?.role !== "admin") {
    return <EmptyState title="Admins only">You don&apos;t have access to this page.</EmptyState>;
  }
  return (
    <>
      <PageHeader
        title="Admin"
        description="Remove listings from Browse. Manage neighbors and watch automation health here."
      />
      <div className="space-y-10">
        <Section title="Automation health">
          <AutomationHealth />
        </Section>
        <Section title="Neighbors">
          <NeighborsTable />
        </Section>
        <Section title="All loans">
          <AllLoans />
        </Section>
      </div>
    </>
  );
}
