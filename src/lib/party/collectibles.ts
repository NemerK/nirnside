/**
 * Loads what the Collectibles pages read, once for every look: the
 * catalog's tree and the account's unlocked ids, handed to the pure model
 * (`game/collectibles.ts`).
 */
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

export interface CrateRow {
  crateId: number;
  name: string;
  description: string | null;
  icon: string | null;
  count: number | null;
}

export interface CollectiblesPageData {
  collection: Collection;
  /** Whether a catalog scan has listed the tree (Catalog 0.2.15+). */
  catalogued: boolean;
  crates: { owned: CrateRow[]; onSale: CrateRow | null; known: boolean };
  lastSnapshot: number | null;
}

export function collectiblesPageData(): CollectiblesPageData {
  const account = safe(() => getAccount(), null);
  const catalog = safe(() => getCollectibles().map((r) => r.entry), []);
  const row = (c: { crateId: number; name: string; description?: string | null; icon?: string | null; count?: number | null }): CrateRow => ({
    crateId: c.crateId,
    name: c.name,
    description: c.description ?? null,
    icon: c.icon ?? null,
    count: c.count ?? null,
  });
  return {
    collection: readCollection(catalog, account?.collectibles?.unlocked ?? null),
    catalogued: catalog.length > 0,
    crates: {
      owned: (account?.crownCrates?.owned ?? []).map(row),
      onSale: account?.crownCrates?.onSale ? row(account.crownCrates.onSale) : null,
      known: account?.crownCrates != null,
    },
    lastSnapshot: account?.lastSnapshot ?? null,
  };
}
