"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { timeAgo } from "@/shared/lib/dates";
import { EmptyState, LoadingBlock } from "@/shared/ui/States";
import { activityLabel } from "../loans/activity";

export function AutomationHealth() {
  const health = useQuery(api.admin.recentAutomationFailures);
  const [now] = useState(() => Date.now());
  if (health === undefined) return <LoadingBlock />;

  const isHealthy = health.workflowFailures.length === 0 && health.failedDeliveries.length === 0;
  if (isHealthy)
    return (
      <EmptyState title="All automations healthy">No failed n8n runs or deliveries.</EmptyState>
    );

  return (
    <ul className="divide-y divide-stone-100 rounded-2xl border border-red-200 bg-white text-sm">
      {health.workflowFailures.map((failure) => (
        <li key={failure._id} className="px-5 py-3">
          <p className="font-medium text-stone-900">
            {failure.workflowName}
            {failure.nodeName === undefined ? null : (
              <span className="font-normal text-stone-500"> · {failure.nodeName}</span>
            )}
          </p>
          <p className="text-red-700">{failure.message}</p>
          <p className="text-xs text-stone-500">
            {timeAgo(failure.at, now)}
            {failure.executionUrl === undefined ? null : (
              <>
                {" · "}
                <a
                  href={failure.executionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  Open execution in n8n
                </a>
              </>
            )}
          </p>
        </li>
      ))}
      {health.failedDeliveries.map((event) => (
        <li key={event._id} className="px-5 py-3">
          <p className="font-medium text-stone-900">
            {activityLabel({ ...event, status: "failed" })}
          </p>
          <p className="text-red-700">{event.lastError ?? "Unknown error"}</p>
          <p className="text-xs text-stone-500">
            {timeAgo(event.at, now)} · gave up after {event.attempts} attempts
          </p>
        </li>
      ))}
    </ul>
  );
}
