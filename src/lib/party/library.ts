import "server-only";
import { getDb, remember } from "@/lib/db";
import { getCharactersFull } from "@/lib/db/queries";
import { getScripts, getSets, getSkillLines } from "@/lib/db/catalog-queries";
import { knownScriptNames } from "@/lib/db/overlay";
import { isClassMasteryLineName } from "@/lib/game/class-mastery";
import { houseTotals } from "@/lib/game/houses";
import { omitClasslessDuplicates } from "@/lib/planner/skill-groups";
import { collectiblesPageData } from "@/lib/party/collectibles";
import { outfitBookData } from "@/lib/party/outfit-book";
import { OUTSIDE_COLLECTION } from "@/lib/party/set-collection";
import { companionPageData, houseList } from "@/lib/party/companions";
import type { CatalogSkillLine, CatalogSource } from "@/lib/catalog/schema";
import { haveState, type HaveState } from "@/lib/ui/have";

/**
 * What the account has of each part of the Library, read once so the hub
 * and every Library page count the same way. "Have" is always the game's
 * own answer: pieces in the set collection, lines a character has
 * discovered, scripts a character knows, collectibles the save lists as
 * unlocked. Where no save says, the answer is unknown, not "no".
 */

const safe = <T,>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

export interface LibrarySet {
  id: string;
  name: string;
  href: string;
  icon: string | null;
  source: CatalogSource;
  /**
   * The set collection's category, in the game's order; `OUTSIDE_COLLECTION`
   * for the rest. Before any save has read the collection, the catalog's
   * own category, so nothing is called "not in the collection" unread.
   */
  group: string;
  groupOrder: number;
  /** The zone, dungeon or trial inside the category. */
  place: string | null;
  placeOrder: number;
  /** Pieces collected and pieces there are; null outside the collection. */
  have: number | null;
  total: number | null;
  /** Pieces of the set in bags and banks right now. */
  held: number;
  state: HaveState;
}

interface StickerRow {
  setId: number;
  name: string;
  category: string | null;
  total: number;
  collected: number;
  sub: string | null;
  co: number | null;
  so: number | null;
}

/** Every set in the catalog with the set collection's answer for it. Linked by set id, by name only when a row has none. */
export function librarySets(): LibrarySet[] {
  return remember("library:sets", () => readLibrarySets());
}

function readLibrarySets(): LibrarySet[] {
  const stickers = safe(
    () =>
      getDb()
        .prepare(
          "SELECT setId, name, category, total, collected, json_extract(json,'$.subcategory') sub, json_extract(json,'$.categoryOrder') co, json_extract(json,'$.subOrder') so FROM stickerbook",
        )
        .all() as StickerRow[],
    [],
  );
  const read = stickers.length > 0;
  const byId = new Map(stickers.map((s) => [s.setId, s]));
  const byName = new Map(stickers.map((s) => [s.name.toLowerCase(), s]));
  const held = new Map(
    safe(
      () => getDb().prepare("SELECT lower(setName) n, COUNT(*) c FROM items WHERE setName IS NOT NULL AND setName <> '' GROUP BY lower(setName)").all() as { n: string; c: number }[],
      [],
    ).map((r) => [r.n, r.c]),
  );
  return safe(() => getSets(), []).map(({ entry, source }) => {
    const sticker = (entry.setId != null ? byId.get(entry.setId) : undefined) ?? byName.get(entry.name.toLowerCase()) ?? null;
    const inBags = held.get(entry.name.toLowerCase()) ?? 0;
    return {
      id: entry.id,
      name: entry.name,
      href: `/encyclopedia/sets/${encodeURIComponent(entry.id)}`,
      icon: entry.icon,
      source,
      group: sticker ? sticker.category || "Other" : read ? OUTSIDE_COLLECTION : entry.category || "Other",
      groupOrder: sticker ? (sticker.co ?? 9998) : 9999,
      place: sticker?.sub ?? (sticker || !read ? null : entry.category),
      placeOrder: sticker?.so ?? 9999,
      have: sticker ? sticker.collected : null,
      total: sticker ? sticker.total : null,
      held: inBags,
      state: sticker ? haveState(sticker.collected, sticker.total) : "unknown",
    };
  });
}

export interface LibraryLine {
  id: string;
  name: string;
  category: string;
  className: string | null;
  icon: string | null;
  /** Characters who have the line. */
  characters: number;
  state: HaveState;
}

/**
 * How many characters have a skill line. A class line is matched with its
 * class when both sides name one; a Class Mastery line is the character's
 * own class with the line unlocked (the game hides it otherwise).
 */
export function skillLineHolders(): (line: Pick<CatalogSkillLine, "name" | "category" | "className">) => number {
  const characters = safe(() => getCharactersFull(), []);
  return (line) => {
    const name = line.name.toLowerCase();
    const cls = line.className?.trim().toLowerCase() || null;
    if (isClassMasteryLineName(line.name)) {
      return characters.filter((c) => c.classMastery && cls != null && c.class.toLowerCase() === cls).length;
    }
    return characters.filter((c) =>
      c.skillLines.some((l) => {
        if (l.name.toLowerCase() !== name) return false;
        const theirs = (l as { className?: string | null }).className?.trim().toLowerCase() || null;
        return !cls || !theirs || cls === theirs;
      }),
    ).length;
  };
}

/** Every skill line in the catalog (a class line once), with how many characters have it. */
export function librarySkillLines(): LibraryLine[] {
  return remember("library:skillLines", () => readLibrarySkillLines());
}

function readLibrarySkillLines(): LibraryLine[] {
  const holders = skillLineHolders();
  const known = safe(() => getCharactersFull().length, 0) > 0;
  return omitClasslessDuplicates(safe(() => getSkillLines(), []).map((r) => r.entry)).map((entry) => {
    const characters = holders(entry);
    return {
      id: entry.id,
      name: entry.name,
      category: entry.category,
      className: entry.className,
      icon: entry.icon ?? null,
      characters,
      state: known ? (characters > 0 ? "all" : "none") : "unknown",
    };
  });
}

export interface LibraryTally {
  have: number;
  total: number;
  /** What `have` counts: "complete", "discovered", "owned"… */
  word: string;
}

/** For the Library's front page: how much of each part the account has. Null where no save says. */
export function libraryTallies(): Record<"sets" | "skills" | "scribing" | "houses" | "companions" | "collectibles" | "outfits", LibraryTally | null> {
  return remember("library:tallies", () => readLibraryTallies());
}

function readLibraryTallies(): Record<"sets" | "skills" | "scribing" | "houses" | "companions" | "collectibles" | "outfits", LibraryTally | null> {
  const tally = (have: number, total: number, word: string): LibraryTally | null => (total > 0 ? { have, total, word } : null);

  const sets = librarySets().filter((s) => s.state !== "unknown");
  const lines = librarySkillLines().filter((l) => l.state !== "unknown");
  const scripts = safe(() => getScripts().map((r) => r.entry.name.toLowerCase()), []);
  const knownScripts = safe(() => knownScriptNames(), new Set<string>());
  const hasCharacters = safe(() => getCharactersFull().length, 0) > 0;
  const houses = safe(() => houseTotals(houseList()), null);
  const companions = safe(() => companionPageData().guide.companions, []);
  // The Library counts everything the scan read, hidden-until-owned included.
  const collection = safe(() => collectiblesPageData({ everything: true }).collection, null);
  const outfits = safe(() => outfitBookData().book, null);

  return {
    sets: tally(sets.filter((s) => s.state === "all").length, sets.length, "sets complete"),
    skills: tally(lines.filter((l) => l.state === "all").length, lines.length, "lines discovered"),
    scribing: hasCharacters ? tally(scripts.filter((n) => knownScripts.has(n)).length, scripts.length, "scripts known by a character") : null,
    houses: houses ? tally(houses.owned, houses.total, "owned") : null,
    companions: tally(companions.filter((c) => c.owned).length, companions.length, "recruited"),
    collectibles: collection?.ownershipKnown ? tally(collection.owned, collection.total, "unlocked") : null,
    outfits: outfits ? tally(outfits.unlocked, outfits.total, "unlocked") : null,
  };
}
