"use client";

import { useMutation } from "convex/react";
import { useActionState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { LIMITS } from "@convex/model/domain";
import { errorMessage } from "@/shared/lib/errors";
import { todayIso } from "@/shared/lib/dates";
import { Button } from "@/shared/ui/Button";
import { Field, inputClasses } from "@/shared/ui/Field";
import { ErrorText } from "@/shared/ui/States";

type FormState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      values: { startDate: string; endDate: string; message: string };
    };

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export function BorrowForm({ toolId, onDone }: { toolId: Id<"tools">; onDone: () => void }) {
  const request = useMutation(api.loans.request);
  const today = todayIso();

  const [state, submit, isPending] = useActionState(
    async (_prev: FormState, form: FormData): Promise<FormState> => {
      const values = {
        startDate: field(form, "startDate"),
        endDate: field(form, "endDate"),
        message: field(form, "message"),
      };
      try {
        await request({ toolId, ...values });
        onDone();
        return { status: "idle" };
      } catch (error: unknown) {
        return { status: "error", message: errorMessage(error), values };
      }
    },
    { status: "idle" },
  );

  const values = state.status === "error" ? state.values : undefined;
  return (
    <form action={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="From">
          <input
            name="startDate"
            type="date"
            required
            min={today}
            defaultValue={values?.startDate ?? today}
            className={inputClasses}
          />
        </Field>
        <Field label="Until">
          <input
            name="endDate"
            type="date"
            required
            min={today}
            defaultValue={values?.endDate ?? today}
            className={inputClasses}
          />
        </Field>
      </div>
      <Field
        label="Message (optional)"
        hint={`Up to ${LIMITS.requestMessageMax} characters. Visible to the lender.`}
      >
        <textarea
          name="message"
          rows={3}
          maxLength={LIMITS.requestMessageMax}
          defaultValue={values?.message ?? ""}
          className={inputClasses}
        />
      </Field>
      {state.status === "error" ? <ErrorText>{state.message}</ErrorText> : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Sending…" : "Send request"}
        </Button>
      </div>
    </form>
  );
}
