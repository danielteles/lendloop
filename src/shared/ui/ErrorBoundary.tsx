"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { errorMessage } from "@/shared/lib/errors";

type Props = { children: ReactNode };
type State = { error: unknown };

/** One per independent region, so a failing list doesn't blank the page. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: undefined };

  static getDerivedStateFromError(error: unknown): State {
    return { error };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    // Production: send to Sentry/Datadog with the release tag (see docs/production.md).
    console.error("Render error", error, info.componentStack);
  }

  override render() {
    if (this.state.error === undefined) return this.props.children;
    return (
      <div
        role="alert"
        className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800"
      >
        <p className="font-medium">This section couldn&apos;t load.</p>
        <p className="mt-1">{errorMessage(this.state.error)}</p>
        <button
          type="button"
          className="mt-3 font-medium underline"
          onClick={() => {
            this.setState({ error: undefined });
          }}
        >
          Try again
        </button>
      </div>
    );
  }
}
