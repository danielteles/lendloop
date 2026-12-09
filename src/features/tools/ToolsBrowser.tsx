"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { CATEGORY_LABELS, type ToolCategory } from "@convex/model/domain";
import { EmptyState, LoadingBlock } from "@/shared/ui/States";
import { ToolCard } from "./ToolCard";

export function ToolsBrowser({ category }: { category: ToolCategory | undefined }) {
  const tools = useQuery(api.tools.browse, category === undefined ? {} : { category });
  const [lastRequested, setLastRequested] = useState<string | undefined>(undefined);

  if (tools === undefined) return <LoadingBlock label="Loading tools…" />;
  return (
    <>
      {lastRequested === undefined ? null : (
        <p
          role="status"
          className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          Request for the {lastRequested} sent. Track it under My requests.
        </p>
      )}
      {tools.length === 0 ? (
        <EmptyState
          title={
            category === undefined
              ? "No tools listed yet"
              : `No ${CATEGORY_LABELS[category].toLowerCase()} listed yet`
          }
        >
          Be the first: list something from your shed under My listings.
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <ToolCard key={tool._id} tool={tool} onRequested={setLastRequested} />
          ))}
        </div>
      )}
    </>
  );
}
