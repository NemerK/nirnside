"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, ChevronsUpDown } from "lucide-react";
import { FilterBar } from "@/components/filter-bar";
import { compareSort, toggleSort, type SortState } from "@/lib/ui/column-sort";
import { filterCounts, filterRows, type TableFilter } from "@/lib/ui/row-filter";

/**
 * A table whose columns sort when you click their header, as in a
 * spreadsheet: once ascending, again descending, a third time back to the
 * page's own order. Blanks stay at the bottom either way.
 *
 * It filters the same way for every table: give rows `tags` and the table
 * `filters`, and a row of chips picks between them; any table with ten rows
 * or more also gets a search box over its rows' text. Both are kept in the
 * table, not the address, and sit above it in the same panel.
 *
 * Pages (server or client) hand it the cells already drawn plus one sort
 * value per cell, so each look keeps its own markup and the sorting is
 * written once. Colors and spacing come from the look (`.data-table` or the
 * classes passed in).
 */

export type SortValue = string | number | null | undefined;

export interface SortableColumn {
  /** Header text. Also names the column for screen readers when `hideLabel` is set. */
  label: string;
  /** A figure: right-aligned, and the header's arrow sits on its left. */
  num?: boolean;
  /** Not sortable (a meter, a note). */
  fixed?: boolean;
  /** Draw the header empty (the label stays for screen readers). */
  hideLabel?: boolean;
  /** Classes for the header cell. */
  className?: string;
  /** Classes for this column's body cells. */
  cellClassName?: string;
  title?: string;
}

export interface SortableRow {
  key: string;
  cells: ReactNode[];
  /** One value per column, used for sorting. Numbers sort as numbers; text sorts naturally ("Lv 9" before "Lv 10"). */
  sort: SortValue[];
  className?: string;
  /** Which of the table's `filters` this row belongs under. */
  tags?: string[];
  /** What the search looks through; without it, the row's text sort values. */
  text?: string;
}

/** Rows from this many up get a search box unless the page says otherwise. */
const SEARCH_FROM = 10;

export function SortableTable({
  columns,
  rows,
  className = "data-table",
  headClassName,
  headRowClassName,
  bodyRowClassName,
  initial = null,
  caption,
  crosshair,
  filters,
  search = "auto",
  toolsClassName = "px-4 pt-3",
}: {
  columns: SortableColumn[];
  rows: SortableRow[];
  className?: string;
  /** Classes for <thead> (a sticky header, a background). */
  headClassName?: string;
  headRowClassName?: string;
  bodyRowClassName?: string;
  /** Start sorted by a column (its index), ascending or descending. */
  initial?: SortState<string>;
  caption?: string;
  /** Light the hovered cell's row and column (crosshair.css). */
  crosshair?: boolean;
  /** Chips that narrow the rows by their `tags`. One at a time; a filter no row is under isn't offered. */
  filters?: TableFilter[];
  /** A search box over the rows' text. "auto": from ten rows up. */
  search?: boolean | "auto";
  /** Classes for the row of chips and search above the table (its padding inside the panel). */
  toolsClassName?: string;
}) {
  const [sort, setSort] = useState<SortState<string>>(initial);
  const [tag, setTag] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const chips = useMemo(() => filterCounts(rows, filters ?? []), [rows, filters]);
  const activeTag = tag && chips.some((c) => c.id === tag) ? tag : null;
  const searchable = search === true || (search === "auto" && rows.length >= SEARCH_FROM);
  const shown = useMemo(() => {
    const kept = activeTag || query ? filterRows(rows, activeTag, query) : rows;
    if (!sort) return kept;
    const col = Number(sort.key);
    return [...kept].sort((a, b) => compareSort(a.sort[col], b.sort[col], sort.dir));
  }, [rows, sort, activeTag, query]);
  const narrowed = activeTag != null || query.trim() !== "";

  return (
    <>
      <FilterBar
        chips={chips}
        tag={activeTag}
        onTag={setTag}
        searchable={searchable}
        query={query}
        onQuery={setQuery}
        shown={shown.length}
        total={rows.length}
        label={caption}
        className={toolsClassName}
      />
      <table className={className} data-crosshair={crosshair ? "" : undefined}>
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead className={headClassName}>
          <tr className={headRowClassName}>
            {columns.map((c, i) => {
              const active = sort?.key === String(i);
              const ariaSort = active ? (sort.dir === "asc" ? "ascending" : "descending") : c.fixed ? undefined : "none";
              const label = c.hideLabel ? <span className="sr-only">{c.label}</span> : c.label;
              return (
                <th key={i} className={`${c.num ? "num" : ""} ${c.className ?? ""}`} aria-sort={ariaSort} scope="col" title={c.title}>
                  {c.fixed ? (
                    label
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSort((s) => toggleSort(s, String(i)))}
                      title={c.title ?? `Sort by ${c.label}`}
                      className={`group/sort inline-flex max-w-full items-center gap-1 ${c.num ? "w-full flex-row-reverse justify-start" : ""} ${
                        active ? "text-fg" : "hover:text-fg"
                      }`}
                    >
                      <span className="truncate">{label}</span>
                      {active ? (
                        sort.dir === "asc" ? (
                          <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        )
                      ) : (
                        <ChevronsUpDown className="h-3 w-3 shrink-0 opacity-30 group-hover/sort:opacity-80" aria-hidden />
                      )}
                    </button>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.key} className={`${bodyRowClassName ?? ""} ${r.className ?? ""}`}>
              {r.cells.map((cell, i) => (
                <td key={i} className={`${columns[i]?.num ? "num" : ""} ${columns[i]?.cellClassName ?? ""}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
          {shown.length === 0 && narrowed ? (
            <tr className={bodyRowClassName}>
              <td colSpan={columns.length} className="text-fg-subtle">
                Nothing matches. Clear the filter to see all {rows.length}.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </>
  );
}
