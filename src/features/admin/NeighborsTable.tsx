"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { useMutationAction } from "@/shared/lib/useMutationAction";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { ErrorText, LoadingBlock } from "@/shared/ui/States";

export function NeighborsTable() {
  const users = useQuery(api.users.listForAdmin);
  if (users === undefined) return <LoadingBlock />;
  return (
    <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-stone-100 text-xs text-stone-500 uppercase">
          <tr>
            <th scope="col" className="px-5 py-3 font-medium">
              Neighbor
            </th>
            <th scope="col" className="px-5 py-3 font-medium">
              Listings
            </th>
            <th scope="col" className="px-5 py-3 font-medium">
              Status
            </th>
            <th scope="col" className="px-5 py-3">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {users.map((user) => (
            <tr key={user._id}>
              <td className="px-5 py-3">
                <p className="font-medium text-stone-900">{user.firstName}</p>
                <p className="text-xs text-stone-500">{user.email}</p>
              </td>
              <td className="px-5 py-3 text-stone-600">{user.activeListings}</td>
              <td className="space-x-1 px-5 py-3">
                {user.role === "admin" ? <Badge>Admin</Badge> : null}
                {user.isTrustedLender ? <Badge tone="blue">Trusted Lender</Badge> : null}
              </td>
              <td className="px-5 py-3 text-right">
                <TrustToggle userId={user._id} isTrusted={user.isTrustedLender} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TrustToggle({ userId, isTrusted }: { userId: Id<"users">; isTrusted: boolean }) {
  const setTrusted = useMutation(api.users.setTrustedLender);
  const { run, isPending, error } = useMutationAction();
  return (
    <>
      <Button
        variant={isTrusted ? "ghost" : "secondary"}
        disabled={isPending}
        onClick={() => {
          run(() => setTrusted({ userId, isTrusted: !isTrusted }));
        }}
      >
        {isTrusted ? "Remove Trusted Lender" : "Mark Trusted Lender"}
      </Button>
      {error === undefined ? null : <ErrorText>{error}</ErrorText>}
    </>
  );
}
