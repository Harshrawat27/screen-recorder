"use client";

import { Icon } from "@/components/app/icon";
import { btn } from "@/components/app/ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export const SORTS = {
  newest: "Newest first",
  oldest: "Oldest first",
  watched: "Most watched",
  name: "Name",
  longest: "Longest",
} as const;
export type Sort = keyof typeof SORTS;

type Sortable = { title: string; views: number; createdAt?: number | null; seconds?: number | null };

/** The videos in the chosen order. Ones with the same value keep the order they came in. */
export function sorted<T extends Sortable>(videos: T[], sort: Sort): T[] {
  const by: Record<Sort, (a: T, b: T) => number> = {
    newest: (a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0),
    oldest: (a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0),
    watched: (a, b) => b.views - a.views,
    name: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: "base" }),
    longest: (a, b) => (b.seconds ?? 0) - (a.seconds ?? 0),
  };
  return [...videos].sort(by[sort]);
}

/** `stats`: views aren't counted on the free plan, so there's nothing to sort by. */
export function LibrarySort({ value, onChange, stats = true }: { value: Sort; onChange: (sort: Sort) => void; stats?: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={btn("quiet", "md", "data-popup-open:bg-sunken")}>
        {SORTS[value]}
        <Icon name="chevron-down" size={14} className="text-muted" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(next as Sort)}>
          {(Object.keys(SORTS) as Sort[])
            .filter((s) => stats || s !== "watched")
            .map((s) => (
              <DropdownMenuRadioItem key={s} value={s}>
                {SORTS[s]}
              </DropdownMenuRadioItem>
            ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
