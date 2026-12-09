import type { Metadata } from "next";
import { MyListings } from "@/features/tools/MyListings";
import { ErrorBoundary } from "@/shared/ui/ErrorBoundary";

export const metadata: Metadata = { title: "My listings · LendLoop" };

export default function ListingsPage() {
  return (
    <ErrorBoundary>
      <MyListings />
    </ErrorBoundary>
  );
}
