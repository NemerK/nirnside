"use client";

import { Search, X } from "lucide-react";
import type { TableFilter } from "@/lib/ui/row-filter";

const chipClass = (on: boolean) =>
  `inline-flex items-baseline gap-1.5 rounded-md border px-2.5 py-1 text-[13px] ${on ? "border-accent/50 bg-accent-soft text-fg" : "border-border text-fg-muted hover:text-fg"}`;

/**
 * The row of filter chips and the search box above a list. One copy for every
 * table and board, so filtering looks and behaves the same wherever it is:
 * "All" first, one filter at a time, a count on each, and a way back.
 * `SortableTable` draws it for itself; a client board that keeps its own rows
 * uses it with `filterRows` and `filterCounts` (lib/ui/row-filter.ts).
 */
export function FilterBar({
  chips,
  tag,
  onTag,
  searchable,
  query,
  onQuery,
  shown,
  total,
  label,
  className = "",
}: {
  chips: (TableFilter & { count: number })[];
  tag: string | null;
  onTag: (tag: string | null) => void;
  searchable: boolean;
  query: string;
  onQuery: (query: string) => void;
  /** How many rows are showing, and how many there are. */
  shown: number;
  total: number;
  /** What is being filtered, for screen readers. */
  label?: string;
  className?: string;
}) {
  if (chips.length === 0 && !searchable) return null;
  const narrowed = tag != null || query.trim() !== "";
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${className}`} role="group" aria-label={label ? `Filter ${label}` : "Filter"}>
      {chips.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={chipClass(tag == null)} aria-pressed={tag == null} onClick={() => onTag(null)}>
            All <span className="text-[12px] tabular-nums text-fg-subtle">{total}</span>
          </button>
          {chips.map((f) => (
            <button
              key={f.id}
              type="button"
              className={chipClass(tag === f.id)}
              aria-pressed={tag === f.id}
              title={f.title}
              onClick={() => onTag(tag === f.id ? null : f.id)}
            >
              {f.label} <span className="text-[12px] tabular-nums text-fg-subtle">{f.count}</span>
            </button>
          ))}
        </div>
      ) : null}
      {searchable ? (
        <label className="relative ml-auto block w-56 max-w-full">
          <span className="sr-only">Search {label ?? "this list"}</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search"
            className="w-full rounded-md border border-border bg-transparent py-1 pl-8 pr-2 text-[13px] text-fg placeholder:text-fg-subtle focus:border-accent/60 focus:outline-none"
          />
        </label>
      ) : null}
      {narrowed ? (
        <span className="flex items-center gap-2 text-[12px] text-fg-subtle" aria-live="polite">
          {shown} of {total}
          <button
            type="button"
            className="inline-flex items-center gap-1 text-fg-muted hover:text-fg"
            onClick={() => {
              onTag(null);
              onQuery("");
            }}
          >
            <X className="h-3 w-3" aria-hidden /> Clear
          </button>
        </span>
      ) : null}
    </div>
  );
}
