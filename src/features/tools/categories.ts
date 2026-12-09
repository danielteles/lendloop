import { CATEGORY_LABELS, TOOL_CATEGORIES, type ToolCategory } from "@convex/model/domain";

export function isToolCategory(value: unknown): value is ToolCategory {
  return typeof value === "string" && (TOOL_CATEGORIES as readonly string[]).includes(value);
}

export const CATEGORY_OPTIONS = TOOL_CATEGORIES.map((value) => ({
  value,
  label: CATEGORY_LABELS[value],
}));
