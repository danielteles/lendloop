"use client";

import { useMutation } from "convex/react";
import { useActionState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import {
  CONDITION_LABELS,
  LIMITS,
  TOOL_CONDITIONS,
  type ToolCategory,
  type ToolCondition,
} from "@convex/model/domain";
import { errorMessage } from "@/shared/lib/errors";
import { Button } from "@/shared/ui/Button";
import { Field, inputClasses } from "@/shared/ui/Field";
import { ErrorText } from "@/shared/ui/States";
import { CATEGORY_OPTIONS, isToolCategory } from "./categories";

export type ToolDraft = {
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
};

const EMPTY_DRAFT: ToolDraft = {
  name: "",
  category: "power_tools",
  condition: "good",
  description: "",
};

function isToolCondition(value: unknown): value is ToolCondition {
  return typeof value === "string" && (TOOL_CONDITIONS as readonly string[]).includes(value);
}

function readDraft(form: FormData): ToolDraft | undefined {
  const name = form.get("name");
  const category = form.get("category");
  const condition = form.get("condition");
  const description = form.get("description");
  if (typeof name !== "string" || typeof description !== "string") return undefined;
  if (!isToolCategory(category) || !isToolCondition(condition)) return undefined;
  return { name, category, condition, description };
}

type FormState = { status: "idle" } | { status: "error"; message: string; draft: ToolDraft };

type ToolFormProps = {
  /** Present when editing an existing listing. */
  toolId?: Id<"tools">;
  initial?: ToolDraft;
  onDone: () => void;
};

export function ToolForm({ toolId, initial = EMPTY_DRAFT, onDone }: ToolFormProps) {
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);

  const [state, submit, isPending] = useActionState(
    async (_prev: FormState, form: FormData): Promise<FormState> => {
      const draft = readDraft(form);
      if (draft === undefined)
        return { status: "error", message: "Please fill in every field.", draft: initial };
      try {
        if (toolId === undefined) await create(draft);
        else await update({ toolId, ...draft });
        onDone();
        return { status: "idle" };
      } catch (error: unknown) {
        return { status: "error", message: errorMessage(error), draft };
      }
    },
    { status: "idle" },
  );

  const values = state.status === "error" ? state.draft : initial;
  return (
    <form action={submit} className="space-y-4">
      <Field label="Name">
        <input
          name="name"
          required
          minLength={LIMITS.toolNameMin}
          maxLength={LIMITS.toolNameMax}
          defaultValue={values.name}
          placeholder="e.g. Cordless drill"
          className={inputClasses}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Category">
          <select name="category" defaultValue={values.category} className={inputClasses}>
            {CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Condition">
          <select name="condition" defaultValue={values.condition} className={inputClasses}>
            {TOOL_CONDITIONS.map((condition) => (
              <option key={condition} value={condition}>
                {CONDITION_LABELS[condition]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field
        label="Short description"
        hint="What's included, any quirks. Don't add contact details. Requests go through LendLoop."
      >
        <textarea
          name="description"
          rows={3}
          maxLength={LIMITS.descriptionMax}
          defaultValue={values.description}
          className={inputClasses}
        />
      </Field>
      {state.status === "error" ? <ErrorText>{state.message}</ErrorText> : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving…" : toolId === undefined ? "List tool" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
