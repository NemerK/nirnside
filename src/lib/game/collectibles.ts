/**
 * Collectibles: the game's Collections tree (mounts, pets, costumes,
 * mementos, emotes and the rest) and which of it the account has unlocked.
 *
 * Sources.
 *
 * | Fact | Where it comes from |
 * | --- | --- |
 * | The tree, in the game's order | Catalog 0.2.15+: `GetCollectibleCategoryInfo`, `GetCollectibleSubCategoryInfo`, `GetCollectibleId` |
 * | What a collectible is, and how the game says you get it | `GetCollectibleDescription`, `GetCollectibleHint` |
 * | Listed only once unlocked | `GetCollectibleHideMode` |
 * | Unlocked | Snapshot 0.9.52+: `IsCollectibleUnlocked`, ids only |
 * | Crown Crates held, and the season on sale | Snapshot 0.9.52+: `GetNextOwnedCrownCrateId`, `GetOnSaleCrownCrateId` |
 *
 * Outfit styles (`outfits.ts`), houses (`houses.ts`) and companions
 * (`companions.ts`) are collectibles too and have their own models.
 *
 * **Where a collectible comes from** is only ever the game's own hint.
 * `sourceKind` sorts hints into a few broad kinds by the words in them, so
 * a page can gather "everything from Crown Crates"; it is a reading of the
 * game's sentence, not a fact of its own, and the hint is always shown
 * beside it. Not encoded, because the API keeps them from addons: what a
 * Crown Crate holds, its reward tiers and its Crown Gem prices (the store
 * functions that would list them are private). A crate's contents are
 * therefore the collectibles whose hint names it, and nothing more.
 */

export interface CollectibleFact {
  collectibleId: number;
  name: string;
  description?: string | null;
  hint?: string | null;
  icon?: string | null;
  category?: string | null;
  subcategory?: string | null;
  kind?: string | null;
  order?: number | null;
  hiddenWhenLocked?: boolean | null;
  purchasable?: boolean | null;
  achievement?: string | null;
}

export const SOURCE_KINDS = [
  { id: "crate", label: "Crown Crates" },
  { id: "store", label: "Crown Store" },
  { id: "achievement", label: "Achievements" },
  { id: "quest", label: "Quests" },
  { id: "event", label: "Events" },
  { id: "other", label: "Other sources" },
  { id: "none", label: "No source given" },
] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number]["id"];

/**
 * The broad kind of a hint, by its own words. First match wins, so a
 * hint naming both a crate and the store counts as a crate.
 */
export function sourceKind(hint: string | null | undefined): SourceKind {
  const text = (hint ?? "").trim().toLowerCase();
  if (!text) return "none";
  if (/\bcrown crates?\b|\bcrates?\b/.test(text)) return "crate";
  if (/\bcrown store\b|\bcrowns\b|\bpurchas/.test(text)) return "store";
  if (/\bachievement/.test(text)) return "achievement";
  if (/\bquest/.test(text)) return "quest";
  if (/\bevent\b|\bfestival\b|\bjubilee\b|\bcelebration\b/.test(text)) return "event";
  return "other";
}

export interface CollectibleReading {
  collectibleId: number;
  name: string;
  description: string | null;
  /** The game's own line on how to get it. */
  hint: string | null;
  icon: string | null;
  category: string;
  subcategory: string | null;
  kind: string | null;
  source: SourceKind;
  /** Null when no save has listed what is unlocked yet. */
  owned: boolean | null;
}

export interface CollectionGroup {
  name: string;
  owned: number;
  total: number;
  items: CollectibleReading[];
}

export interface CollectionCategory {
  name: string;
  owned: number;
  total: number;
  /** In the game's order. A category with no sub-categories has one group, named like itself. */
  groups: CollectionGroup[];
}

export interface Collection {
  categories: CollectionCategory[];
  owned: number;
  total: number;
  /** Whether a save has said what is unlocked (Snapshot 0.9.52+). */
  ownershipKnown: boolean;
}

const text = (v: string | null | undefined): string | null => (v && v.trim() ? v.trim() : null);

/**
 * The whole tree, each collectible marked owned or not. A collectible the
 * game lists only once unlocked is left out until the account has it, as
 * the game's own window does.
 */
export function readCollection(catalog: readonly CollectibleFact[], unlocked: readonly number[] | null | undefined): Collection {
  const ownershipKnown = Array.isArray(unlocked);
  const have = new Set(unlocked ?? []);
  const categories = new Map<string, Map<string, CollectibleReading[]>>();
  const seen = new Set<number>();
  const ordered = [...catalog].sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER));
  for (const c of ordered) {
    if (seen.has(c.collectibleId)) continue;
    seen.add(c.collectibleId);
    const owned = ownershipKnown ? have.has(c.collectibleId) : null;
    if (c.hiddenWhenLocked && owned !== true) continue;
    const category = text(c.category) ?? "Other";
    const group = text(c.subcategory) ?? category;
    const reading: CollectibleReading = {
      collectibleId: c.collectibleId,
      name: c.name,
      description: text(c.description),
      hint: text(c.hint),
      icon: text(c.icon),
      category,
      subcategory: text(c.subcategory),
      kind: text(c.kind),
      source: sourceKind(c.hint),
      owned,
    };
    if (!categories.has(category)) categories.set(category, new Map());
    const groups = categories.get(category)!;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push(reading);
  }
  const out: CollectionCategory[] = [...categories].map(([name, groups]) => {
    const list = [...groups].map(([groupName, items]) => ({
      name: groupName,
      owned: items.filter((i) => i.owned === true).length,
      total: items.length,
      items,
    }));
    return { name, owned: list.reduce((n, g) => n + g.owned, 0), total: list.reduce((n, g) => n + g.total, 0), groups: list };
  });
  return {
    categories: out,
    owned: out.reduce((n, c) => n + c.owned, 0),
    total: out.reduce((n, c) => n + c.total, 0),
    ownershipKnown,
  };
}

export function allCollectibles(collection: Collection): CollectibleReading[] {
  return collection.categories.flatMap((c) => c.groups.flatMap((g) => g.items));
}

export interface SourceTally {
  id: SourceKind;
  label: string;
  owned: number;
  total: number;
}

/** How much of the collection each kind of source accounts for, in `SOURCE_KINDS` order; empty kinds left out. */
export function sourceTallies(collection: Collection): SourceTally[] {
  const items = allCollectibles(collection);
  return SOURCE_KINDS.flatMap((k) => {
    const mine = items.filter((i) => i.source === k.id);
    return mine.length ? [{ id: k.id, label: k.label, owned: mine.filter((i) => i.owned === true).length, total: mine.length }] : [];
  });
}

/**
 * Collectibles of one kind of source, gathered under the game's exact
 * hint: every collectible that shares a sentence shares a group. For
 * Crown Crates that is one group per crate wherever the game names it.
 * Largest group first.
 */
export function bySourceHint(collection: Collection, kind: SourceKind): CollectionGroup[] {
  const groups = new Map<string, CollectibleReading[]>();
  for (const item of allCollectibles(collection)) {
    if (item.source !== kind) continue;
    const key = item.hint ?? "No source given";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }
  return [...groups]
    .map(([name, items]) => ({ name, owned: items.filter((i) => i.owned === true).length, total: items.length, items }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export type OwnedFilter = "all" | "owned" | "missing";

/** Narrow groups to owned or missing and to a search over name, hint and description; empty groups drop out. */
export function filterGroups(groups: readonly CollectionGroup[], show: OwnedFilter, query: string): CollectionGroup[] {
  const q = query.trim().toLowerCase();
  return groups.flatMap((g) => {
    const items = g.items.filter((i) => {
      if (show === "owned" && i.owned !== true) return false;
      if (show === "missing" && i.owned !== false) return false;
      if (!q) return true;
      return [i.name, i.hint, i.description, i.kind].some((t) => t?.toLowerCase().includes(q));
    });
    return items.length ? [{ ...g, items }] : [];
  });
}
