/** Resource-level rules on top of the role wrappers in ./functions. */
import type { Doc } from "../_generated/dataModel";
import type { LoanParty } from "../model/loanRules";
import { appError } from "./errors";
import type { Viewer } from "./functions";

export function canManageTool(viewer: Viewer, tool: Doc<"tools">): boolean {
  return viewer.role === "admin" || tool.ownerId === viewer._id;
}

export function assertCanEditTool(viewer: Viewer, tool: Doc<"tools">): void {
  // Admins may remove any listing, but only the owner edits its content.
  if (tool.ownerId !== viewer._id)
    throw appError("FORBIDDEN", "You can only edit your own listings.");
  if (tool.status === "removed") throw appError("CONFLICT", "This listing was removed.");
}

export function loanPartyOf(viewer: Viewer, loan: Doc<"loans">): LoanParty | undefined {
  if (loan.lenderId === viewer._id) return "lender";
  if (loan.borrowerId === viewer._id) return "borrower";
  return undefined;
}
