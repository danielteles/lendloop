// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConvexError } from "convex/values";
import { describe, expect, it, vi } from "vitest";
import type { Id } from "@convex/_generated/dataModel";
import { renderWithConvex } from "@/shared/testing/renderWithConvex";
import { BorrowForm } from "./BorrowForm";

const toolId = "tool_fixture" as Id<"tools">;

async function fillForm(user: ReturnType<typeof userEvent.setup>) {
  const from = screen.getByLabelText("From");
  const until = screen.getByLabelText("Until");
  await user.clear(from);
  await user.type(from, "2030-01-14");
  await user.clear(until);
  await user.type(until, "2030-01-15");
  await user.type(screen.getByLabelText("Message (optional)"), "Street party");
}

describe("BorrowForm", () => {
  it("sends the request and closes on success", async () => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    const { mutationCalls } = renderWithConvex(<BorrowForm toolId={toolId} onDone={onDone} />);

    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Send request" }));

    await vi.waitFor(() => {
      expect(onDone).toHaveBeenCalledOnce();
    });
    expect(mutationCalls()).toEqual([
      {
        name: "loans:request",
        args: { toolId, startDate: "2030-01-14", endDate: "2030-01-15", message: "Street party" },
      },
    ]);
  });

  it("shows the server's error and keeps what the user entered", async () => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    renderWithConvex(<BorrowForm toolId={toolId} onDone={onDone} />, () =>
      Promise.reject(
        new ConvexError({
          code: "CONFLICT",
          message: "The tool is already lent out for some of those dates.",
        }),
      ),
    );

    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("already lent out");
    expect(screen.getByLabelText("From")).toHaveValue("2030-01-14");
    expect(screen.getByLabelText("Until")).toHaveValue("2030-01-15");
    expect(screen.getByLabelText("Message (optional)")).toHaveValue("Street party");
    expect(onDone).not.toHaveBeenCalled();
  });
});
