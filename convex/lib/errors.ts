import { ConvexError } from "convex/values";

export type AppErrorCode =
  "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "INVALID_INPUT" | "CONFLICT";

export type AppErrorData = { readonly code: AppErrorCode; readonly message: string };

/** Errors the client may show. Messages never include other users' data. */
export function appError(code: AppErrorCode, message: string): ConvexError<AppErrorData> {
  return new ConvexError({ code, message });
}
