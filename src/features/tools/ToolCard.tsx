"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { CATEGORY_LABELS, CONDITION_LABELS } from "@convex/model/domain";
import { useMutationAction } from "@/shared/lib/useMutationAction";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { ErrorText } from "@/shared/ui/States";
import { AvailabilityBadge } from "./AvailabilityBadge";
import { BorrowForm } from "./BorrowForm";

export type BrowsableTool = FunctionReturnType<typeof api.tools.browse>[number];

export function ToolCard({
  tool,
  onRequested,
}: {
  tool: BrowsableTool;
  onRequested: (toolName: string) => void;
}) {
  const [isBorrowOpen, setIsBorrowOpen] = useState(false);
  return (
    <article className="flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-stone-900">{tool.name}</h3>
        <AvailabilityBadge availability={tool.availability} />
      </div>
      <p className="mt-1 text-xs text-stone-500">
        {CATEGORY_LABELS[tool.category]} · {CONDITION_LABELS[tool.condition]}
      </p>
      {tool.description === "" ? null : (
        <p className="mt-3 line-clamp-3 text-sm text-stone-600">{tool.description}</p>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
        <p className="flex items-center gap-1.5 text-sm text-stone-600">
          {tool.isMine ? "Your listing" : <>Lent by {tool.owner.firstName}</>}
          {tool.owner.isTrustedLender ? <Badge tone="blue">Trusted Lender</Badge> : null}
        </p>
        {tool.isMine ? null : (
          <Button
            onClick={() => {
              setIsBorrowOpen(true);
            }}
          >
            Request to borrow
          </Button>
        )}
      </div>
      {tool.canRemove && !tool.isMine ? <AdminRemoveButton toolId={tool._id} /> : null}
      <Dialog
        title={`Borrow: ${tool.name}`}
        isOpen={isBorrowOpen}
        onClose={() => {
          setIsBorrowOpen(false);
        }}
      >
        <BorrowForm
          toolId={tool._id}
          onDone={() => {
            setIsBorrowOpen(false);
            onRequested(tool.name);
          }}
        />
      </Dialog>
    </article>
  );
}

function AdminRemoveButton({ toolId }: { toolId: BrowsableTool["_id"] }) {
  const remove = useMutation(api.tools.remove);
  const { run, isPending, error } = useMutationAction();
  const [isConfirming, setIsConfirming] = useState(false);
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-xs">
      <span className="text-stone-400">Admin</span>
      <button
        type="button"
        disabled={isPending}
        onBlur={() => {
          setIsConfirming(false);
        }}
        onClick={() => {
          if (isConfirming) run(() => remove({ toolId }));
          else setIsConfirming(true);
        }}
        className="font-medium text-red-700 hover:underline disabled:text-red-300"
      >
        {isConfirming ? "Click again to remove this listing" : "Remove listing"}
      </button>
      {error === undefined ? null : <ErrorText>{error}</ErrorText>}
    </div>
  );
}
