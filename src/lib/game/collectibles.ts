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
 * | Order inside a category: unlocked first, then the collectible's sort order, then name | ESOUI `collectibledatamanager.lua` (`ZO_DefaultSortedCollectibles`); the number is `GetCollectibleSortOrder`, Catalog 0.2.16+ |
 * | Order of categories and sub-categories | Their index, which is how the game's window walks them (`CategoryIterator`, `SubcategoryIterator`) |
 *
 * Outfit styles (`outfits.ts`), houses (`houses.ts`) and companions
 * (`companions.ts`) are collectibles too and have their own models.
 *
 * **Where a collectible comes from** is only ever the game's own hint, and
 * the game gives one for a minority: on a live scan (API 101051, December
 * 2026) 905 of 4,810 collectibles had a hint. `sourceKind` sorts the hints
 * there are into a few broad kinds by their words, checked against that
 * scan's sentences; it is a reading of the game's sentence, not a fact of
 * its own, and the hint is always shown beside it.
 *
 * A hint also carries the game's notes ("This mount doesn't increase your
 * movement speed.", "Multi-Rider Mount"). The game sets each note as its
 * own paragraph, wholly inside color markup, and `readHint` tells the two
 * apart by that alone.
 *
 * **There is no Crown Crates view, on purpose.** The game does not say
 * which collectibles come from crates: in that scan no hint reads
 * "Acquired from … Crown Crates" (two hidden mounts mention a crate in
 * passing), the functions that list a crate's rewards answer only while
 * one is being opened, the store's are private, and
 * `GetOnSaleCrownCrateId` returned a placeholder ("Crown Crate", "A
 * mystery collection of items!", no icon). An earlier view was built on
 * the guess that hints name crates; the scan showed they do not, so it
 * and the addon's crate read were removed.
 */

import { esoPlainText } from "../text/eso-markup";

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
  sortOrder?: number | null;
  hiddenWhenLocked?: boolean | null;
  purchasable?: boolean | null;
  achievement?: string | null;
}

export const SOURCE_KINDS = [
  { id: "achievement", label: "Achievements" },
  { id: "quest", label: "Quests" },
  { id: "event", label: "Events" },
  { id: "tome", label: "Tamriel Tomes" },
  { id: "antiquity", label: "Antiquities" },
  { id: "merchant", label: "Merchants" },
  { id: "crown", label: "Crown purchase or promotion" },
  { id: "other", label: "Other sources" },
  { id: "none", label: "No source given" },
] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number]["id"];

export interface HintReading {
  /** How the game says you get it, markup removed; null when the hint is only notes or empty. */
  source: string | null;
  /** The game's other remarks in the hint, markup removed. */
  notes: string[];
}

/**
 * A hint split into its source and its notes. Paragraphs are set apart by
 * a blank line; one wholly inside color markup (`|cRRGGBB … |r`) is a note.
 */
export function readHint(hint: string | null | undefined): HintReading {
  const notes: string[] = [];
  const source: string[] = [];
  for (const raw of (hint ?? "").split(/\n\s*\n/)) {
    const part = raw.trim();
    if (!part) continue;
    const isNote = /^\|c[0-9a-f]{6}[\s\S]*\|r\|?$/i.test(part);
    // The game leaves a stray bar after a few notes ("…|r|").
    const plain = esoPlainText(isNote ? part.replace(/\|$/, "") : part).replace(/\s+/g, " ").trim();
    if (!plain) continue;
    (isNote ? notes : source).push(plain);
  }
  return { source: source.length ? source.join(" ") : null, notes };
}

/**
 * The broad kind of a source line, by its own words. First match wins, in
 * this order: what you must do (an achievement, a quest, an event), then
 * where it is found (a Tamriel Tome, an antiquity), then who sells it.
 * Pass the source from `readHint`, not the raw hint.
 */
export function sourceKind(source: string | null | undefined): SourceKind {
  const text = (source ?? "").trim().toLowerCase();
  if (!text) return "none";
  if (/\bachievement/.test(text)) return "achievement";
  if (/\bquests?\b|\bquest line\b/.test(text)) return "quest";
  if (/\btamriel tome\b/.test(text)) return "tome";
  if (/\bantiquit/.test(text)) return "antiquity";
  // "Acquired through crown purchase, promotion, or event." is the store's line, not an event's.
  if (/\bcrown (purchase|store|gems?)\b|\bcrowns\b/.test(text)) return "crown";
  if (/\bevents?\b|\bfestival\b|\bjubilee\b|\bcelebration\b|\banniversary\b/.test(text)) return "event";
  if (/\bpurchas|\bmerchants?\b|\bstablemasters?\b|\bimpresario\b|\bvendors?\b/.test(text)) return "merchant";
  return "other";
}

export interface CollectibleReading {
  collectibleId: number;
  name: string;
  description: string | null;
  /** The game's own line on how to get it, without its notes or markup. */
  hint: string | null;
  /** The game's other remarks from the same hint ("Multi-Rider Mount"…). */
  notes: string[];
  icon: string | null;
  category: string;
  subcategory: string | null;
  kind: string | null;
  source: SourceKind;
  /** Null when no save has listed what is unlocked yet. */
  owned: boolean | null;
  /** The game's own number for ordering inside a category; null on a scan before Catalog 0.2.16. */
  sortOrder: number | null;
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

/** What a group of one-item groups is called once gathered (`foldSingles`). */
export const OTHERS = "Others";

/**
 * A category's groups with the one-item ones gathered into a single group
 * at the end, so a page is not a row of headings over one tile each. Each
 * gathered collectible keeps its own `subcategory`, which the tile shows.
 * A lone one-item group stays as it is: there is nothing to gather it with.
 */
export function foldSingles(groups: readonly CollectionGroup[]): CollectionGroup[] {
  const singles = groups.filter((g) => g.items.length === 1);
  if (singles.length < 2) return [...groups];
  const items = singles.flatMap((g) => g.items);
  return [...groups.filter((g) => g.items.length !== 1), { name: OTHERS, owned: items.filter((i) => i.owned === true).length, total: items.length, items }];
}

/**
 * The whole tree, each collectible marked owned or not, in the game's
 * order. By default a collectible the game lists only once unlocked is
 * left out until the account has it, as the game's own window does;
 * `everything` keeps them all, for the Library.
 */
export function readCollection(
  catalog: readonly CollectibleFact[],
  unlocked: readonly number[] | null | undefined,
  options: { everything?: boolean } = {},
): Collection {
  const ownershipKnown = Array.isArray(unlocked);
  const have = new Set(unlocked ?? []);
  const categories = new Map<string, Map<string, CollectibleReading[]>>();
  const seen = new Set<number>();
  const ordered = [...catalog].sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER));
  for (const c of ordered) {
    if (seen.has(c.collectibleId)) continue;
    seen.add(c.collectibleId);
    const owned = ownershipKnown ? have.has(c.collectibleId) : null;
    if (c.hiddenWhenLocked && owned !== true && !options.everything) continue;
    const category = text(c.category) ?? "Other";
    const group = text(c.subcategory) ?? category;
    const hint = readHint(c.hint);
    const description = text(c.description);
    const reading: CollectibleReading = {
      collectibleId: c.collectibleId,
      name: c.name,
      description: description ? esoPlainText(description) : null,
      hint: hint.source,
      notes: hint.notes,
      icon: text(c.icon),
      category,
      subcategory: text(c.subcategory),
      kind: text(c.kind),
      source: sourceKind(hint.source),
      owned,
      sortOrder: c.sortOrder ?? null,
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
      items: inGameOrder(items),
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

/**
 * Unlocked first, then the game's sort order, then name. A scan that has
 * no sort order keeps the order it was read in after the unlocked ones.
 */
function inGameOrder(items: CollectibleReading[]): CollectibleReading[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const owned = Number(b.item.owned === true) - Number(a.item.owned === true);
      if (owned) return owned;
      if (a.item.sortOrder != null && b.item.sortOrder != null) return a.item.sortOrder - b.item.sortOrder || a.item.name.localeCompare(b.item.name);
      return a.index - b.index;
    })
    .map((x) => x.item);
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
 * hint: every collectible that shares a sentence shares a group.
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
      return [i.name, i.hint, i.description, i.kind, ...i.notes].some((t) => t?.toLowerCase().includes(q));
    });
    return items.length ? [{ ...g, items }] : [];
  });
}
