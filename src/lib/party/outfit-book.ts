/**
 * Loads the outfit book once for every page that shows it: the account's
 * outfit styles filed as the game's window files them (`readOutfitBook`),
 * and which item styles some character can craft (their motif is known).
 */
import { remember } from "../db";
import { getCharactersFull, getOutfitStyles } from "../db/queries";
import { readOutfitBook, type OutfitBook } from "../game/outfits";
import { knownMotifKeys, motifKey } from "../knowledge/present";
import { liveCharacters } from "../snapshot/roster";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export interface OutfitBookData {
  book: OutfitBook;
  /** Item style names whose motif at least one character knows a chapter of. */
  knownStyles: string[];
}

export function outfitBookData(): OutfitBookData {
  return remember("party:outfitBook", () => readOutfitBookData());
}

function readOutfitBookData(): OutfitBookData {
  const book = readOutfitBook(safe(() => getOutfitStyles(), []));
  const motifs = new Set<string>();
  for (const c of liveCharacters(safe(() => getCharactersFull(), []))) for (const key of knownMotifKeys(c.motifs)) motifs.add(key);
  const names = new Set<string>();
  for (const kind of book.kinds) for (const slot of kind.slots) for (const section of slot.sections) for (const style of section.styles) if (style.itemStyle) names.add(style.itemStyle);
  return { book, knownStyles: [...names].filter((name) => motifs.has(motifKey(name))) };
}
