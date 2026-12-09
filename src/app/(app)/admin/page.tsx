import type { Metadata } from "next";
import { AdminDashboard } from "@/features/admin/AdminDashboard";
import { ErrorBoundary } from "@/shared/ui/ErrorBoundary";

export const metadata: Metadata = { title: "Admin · LendLoop" };

export default function AdminPage() {
  return (
    <ErrorBoundary>
      <AdminDashboard />
    </ErrorBoundary>
  );
}
