/**
 * The account's items, as lists: the whole of them or a filtered part.
 * (Apart from queries.ts so a test can read it: that file is the server's
 * alone.)
 */
import { getDb, rememberData } from "./index";
import type { Item } from "../snapshot/schema";

export interface ItemFilters {
  search?: string;
  location?: string;
  quality?: string;
  setName?: string;
  trait?: string;
  owner?: string;
  /** Backpack-tab id (`weapons`, `apparel`, …). */
  bagCategory?: string;
  /** Subfilter id inside that tab (`one-handed`, `food`, …). */
  bagSubtype?: string;
}

/**
 * Every item row, parsed once, under its row in the table. Every list below
 * is picked from these, so a filter or a search adds no copy to memory
 * (a kept answer for each search typed would have added megabytes each).
 */
function parsedItems(): Record<number, Item> {
  return rememberData("items:parsed", () => {
    const rows = getDb().prepare("SELECT rowid AS row, json FROM items").all() as { row: number; json: string }[];
    const byRow: Record<number, Item> = {};
    for (const r of rows) byRow[r.row] = JSON.parse(r.json) as Item;
    return byRow;
  });
}

export function getItems(filters: ItemFilters = {}): Item[] {
  // The whole list is what most pages ask for: kept. A filtered one is a quick query over the same parsed rows.
  const filtered = Object.values(filters).some((v) => v != null && v !== "");
  return filtered ? readItems(filters) : rememberData("items:all", () => readItems(filters));
}

function readItems(filters: ItemFilters): Item[] {
  const where: string[] = [];
  const params: Record<string, unknown> = {};
  if (filters.search) {
    where.push("(name LIKE @search OR setName LIKE @search)");
    params.search = `%${filters.search}%`;
  }
  if (filters.location) {
    where.push("location = @location");
    params.location = filters.location;
  }
  if (filters.quality) {
    where.push("quality = @quality");
    params.quality = filters.quality;
  }
  if (filters.setName) {
    where.push("setName = @setName");
    params.setName = filters.setName;
  }
  if (filters.trait) {
    where.push("trait = @trait");
    params.trait = filters.trait;
  }
  if (filters.owner) {
    where.push("ownerCharacter = @owner");
    params.owner = filters.owner;
  }
  const parsed = parsedItems();
  const sql =
    "SELECT rowid FROM items" +
    (where.length ? " WHERE " + where.join(" AND ") : "") +
    " ORDER BY name ASC, location ASC LIMIT 5000";
  const rows = getDb().prepare(sql).pluck().all(params) as number[];
  let items: Item[] = [];
  for (const row of rows) {
    const item = parsed[row];
    if (item) items.push(item);
  }
  if (filters.bagCategory) {
    items = items.filter((it) => it.bagCategory === filters.bagCategory);
  }
  if (filters.bagSubtype) {
    items = items.filter((it) => it.bagSubtype === filters.bagSubtype);
  }
  return items;
}
