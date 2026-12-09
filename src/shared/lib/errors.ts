import { ConvexError } from "convex/values";
import type { AppErrorData } from "@convex/lib/errors";

function isAppErrorData(value: unknown): value is AppErrorData {
  return (
    typeof value === "object" &&
    value !== null &&
    "message" in value &&
    typeof value.message === "string"
  );
}

/** Backend errors carry a safe, user-facing message; anything else gets a generic one. */
export function errorMessage(error: unknown): string {
  if (error instanceof ConvexError && isAppErrorData(error.data)) return error.data.message;
  return "Something went wrong. Please try again.";
}
