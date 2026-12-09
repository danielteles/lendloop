"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { CATEGORY_LABELS, CONDITION_LABELS } from "@convex/model/domain";
import { useMutationAction } from "@/shared/lib/useMutationAction";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { ErrorText } from "@/shared/ui/States";
import { AvailabilityBadge } from "./AvailabilityBadge";
import { ToolForm } from "./ToolForm";

type Listing = FunctionReturnType<typeof api.tools.mine>[number];

export function ListingRow({ listing }: { listing: Listing }) {
  const remove = useMutation(api.tools.remove);
  const { run, isPending, error } = useMutationAction();
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <li className="flex flex-wrap items-center gap-4 px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="font-medium text-stone-900">{listing.name}</p>
        <p className="text-xs text-stone-500">
          {CATEGORY_LABELS[listing.category]} · {CONDITION_LABELS[listing.condition]}
        </p>
      </div>
      <AvailabilityBadge availability={listing.availability} />
      {listing.pendingRequestCount > 0 ? (
        <Link href="/incoming">
          <Badge tone="blue">
            {listing.pendingRequestCount} pending{" "}
            {listing.pendingRequestCount === 1 ? "request" : "requests"}
          </Badge>
        </Link>
      ) : null}
      <div className="flex gap-2">
        <Button
          variant="secondary"
          onClick={() => {
            setIsEditing(true);
          }}
        >
          Edit
        </Button>
        <Button
          variant="danger"
          disabled={isPending}
          onBlur={() => {
            setIsConfirming(false);
          }}
          onClick={() => {
            if (isConfirming) run(() => remove({ toolId: listing._id }));
            else setIsConfirming(true);
          }}
        >
          {isConfirming ? "Confirm removal" : "Remove"}
        </Button>
      </div>
      {error === undefined ? null : <ErrorText>{error}</ErrorText>}
      <Dialog
        title="Edit listing"
        isOpen={isEditing}
        onClose={() => {
          setIsEditing(false);
        }}
      >
        <ToolForm
          toolId={listing._id}
          initial={{
            name: listing.name,
            category: listing.category,
            condition: listing.condition,
            description: listing.description,
          }}
          onDone={() => {
            setIsEditing(false);
          }}
        />
      </Dialog>
    </li>
  );
}
