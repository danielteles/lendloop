import Link from "next/link";
import type { ToolCategory } from "@convex/model/domain";
import { CATEGORY_OPTIONS } from "./categories";

/** The filter lives in the URL, so it survives reloads and can be shared. */
export function CategoryFilter({ selected }: { selected: ToolCategory | undefined }) {
  const chips = [{ value: undefined, label: "All" }, ...CATEGORY_OPTIONS];
  return (
    <nav aria-label="Filter by category" className="mb-6 flex flex-wrap gap-2">
      {chips.map((chip) => {
        const isSelected = chip.value === selected;
        return (
          <Link
            key={chip.value ?? "all"}
            href={chip.value === undefined ? "/tools" : `/tools?category=${chip.value}`}
            aria-current={isSelected ? "true" : undefined}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${
              isSelected
                ? "border-stone-900 bg-stone-900 text-white"
                : "border-stone-300 bg-white text-stone-700 hover:border-stone-400"
            }`}
          >
            {chip.label}
          </Link>
        );
      })}
    </nav>
  );
}
