import { render, type RenderResult } from "@testing-library/react";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import type { ReactElement } from "react";
import { vi } from "vitest";

export type MutationHandler = (name: string, args: unknown) => Promise<unknown>;

type RenderWithConvexResult = RenderResult & {
  /** Every mutation the UI sent, by Convex function name (e.g. "loans:approve"). */
  mutationCalls: () => readonly { name: string; args: unknown }[];
};

/**
 * Renders inside a real ConvexProvider. Only the network edge is replaced: the client's
 * `mutation` method answers from `handleMutation` instead of a deployment.
 */
export function renderWithConvex(
  ui: ReactElement,
  handleMutation: MutationHandler = () => Promise.resolve(null),
): RenderWithConvexResult {
  // Never contacted: the client opens a connection lazily, and no query runs in these tests.
  const client = new ConvexReactClient("https://unit-test.convex.cloud");
  const calls: { name: string; args: unknown }[] = [];
  vi.spyOn(client, "mutation").mockImplementation((reference, ...rest) => {
    const name = getFunctionName(reference);
    calls.push({ name, args: rest[0] });
    return handleMutation(name, rest[0]);
  });
  const result = render(<ConvexProvider client={client}>{ui}</ConvexProvider>);
  return { ...result, mutationCalls: () => calls };
}
