"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { EmptyState, LoadingBlock, PageHeader } from "@/shared/ui/States";
import { ListingRow } from "./ListingRow";
import { ToolForm } from "./ToolForm";

export function MyListings() {
  const listings = useQuery(api.tools.mine);
  const [isCreating, setIsCreating] = useState(false);
  const openCreate = () => {
    setIsCreating(true);
  };

  return (
    <>
      <PageHeader
        title="My listings"
        description="Tools you lend to the neighborhood."
        action={<Button onClick={openCreate}>List a tool</Button>}
      />
      {listings === undefined ? <LoadingBlock /> : null}
      {listings?.length === 0 ? (
        <EmptyState title="You haven't listed anything yet">
          Got a ladder, a tent, or a pasta maker gathering dust?{" "}
          <button
            type="button"
            onClick={openCreate}
            className="font-medium text-emerald-700 underline"
          >
            List it
          </button>
          .
        </EmptyState>
      ) : null}
      {listings !== undefined && listings.length > 0 ? (
        <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
          {listings.map((listing) => (
            <ListingRow key={listing._id} listing={listing} />
          ))}
        </ul>
      ) : null}
      <Dialog
        title="List a tool"
        isOpen={isCreating}
        onClose={() => {
          setIsCreating(false);
        }}
      >
        <ToolForm
          onDone={() => {
            setIsCreating(false);
          }}
        />
      </Dialog>
    </>
  );
}
