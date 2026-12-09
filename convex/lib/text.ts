import { appError } from "./errors";

/** Trims and bounds user-entered text; rejects control characters. */
export function cleanText(
  value: string,
  field: string,
  bounds: { readonly min?: number; readonly max: number },
): string {
  const trimmed = value.trim().replace(/\s+/g, " ");
  const min = bounds.min ?? 0;
  if (trimmed.length < min || trimmed.length > bounds.max) {
    throw appError("INVALID_INPUT", `${field} must be ${min}–${bounds.max} characters.`);
  }
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw appError("INVALID_INPUT", `${field} contains invalid characters.`);
  }
  return trimmed;
}
