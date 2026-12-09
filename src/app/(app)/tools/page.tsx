import type { Metadata } from "next";
import { CategoryFilter, ToolsBrowser, isToolCategory } from "@/features/tools";
import { ErrorBoundary } from "@/shared/ui/ErrorBoundary";
import { PageHeader } from "@/shared/ui/States";

export const metadata: Metadata = { title: "Browse tools · LendLoop" };

export default async function ToolsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const { category: raw } = await searchParams;
  const category = isToolCategory(raw) ? raw : undefined;
  return (
    <>
      <PageHeader title="Browse tools" description="Everything your neighbors are happy to lend." />
      <CategoryFilter selected={category} />
      <ErrorBoundary>
        <ToolsBrowser category={category} />
      </ErrorBoundary>
    </>
  );
}
