/**
 * Loads what the Collectibles pages read, once for every look: the
 * catalog's tree and the account's unlocked ids, handed to the pure model
 * (`game/collectibles.ts`).
 */
import { remember } from "../db";
import { getCollectibles } from "../db/catalog-queries";
import { getAccount } from "../db/queries";
import { readCollection, type Collection } from "../game/collectibles";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export interface CollectiblesPageData {
  collection: Collection;
  /** Whether a catalog scan has listed the tree (Catalog 0.2.15+). */
  catalogued: boolean;
  lastSnapshot: number | null;
}

export function collectiblesPageData(options: { everything?: boolean } = {}): CollectiblesPageData {
  return remember(`party:collectibles:${options.everything ? "all" : "own"}`, () => readCollectiblesPageData(options));
}

function readCollectiblesPageData(options: { everything?: boolean }): CollectiblesPageData {
  const account = safe(() => getAccount(), null);
  const catalog = safe(() => getCollectibles().map((r) => r.entry), []);
  return {
    collection: readCollection(catalog, account?.collectibles?.unlocked ?? null, options),
    catalogued: catalog.length > 0,
    lastSnapshot: account?.lastSnapshot ?? null,
  };
}
