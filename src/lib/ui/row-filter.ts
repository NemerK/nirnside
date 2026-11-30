/**
 * Filtering for tables, written once beside the sorting (`column-sort.ts`):
 * a row can carry tags ("owned", "incomplete") that a table's filter chips
 * pick between, and every row can be searched by its text.
 */

export interface FilterableRow {
  /** Which of the table's filters this row belongs under. */
  tags?: readonly string[];
  /** What the search looks through; without it, the row's text sort values. */
  text?: string;
  sort: readonly (string | number | null | undefined)[];
}

export interface TableFilter {
  id: string;
  label: string;
  title?: string;
}

/** The text a search looks through for one row, lower-cased. */
export function rowText(row: FilterableRow): string {
  const text = row.text ?? row.sort.filter((v): v is string => typeof v === "string").join(" ");
  return text.toLowerCase();
}

/** Rows under a filter (null for all) whose text has every word of the query. */
export function filterRows<T extends FilterableRow>(rows: readonly T[], tag: string | null, query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    if (tag && !(row.tags ?? []).includes(tag)) return false;
    if (words.length === 0) return true;
    const text = rowText(row);
    return words.every((w) => text.includes(w));
  });
}

/** How many rows each filter holds; filters with none are left out, so a table never offers an empty one. */
export function filterCounts(rows: readonly FilterableRow[], filters: readonly TableFilter[]): (TableFilter & { count: number })[] {
  return filters
    .map((f) => ({ ...f, count: rows.filter((r) => (r.tags ?? []).includes(f.id)).length }))
    .filter((f) => f.count > 0);
}
