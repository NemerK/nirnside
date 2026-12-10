/**
 * Recipes and motifs, kept once for the account.
 *
 * Until Snapshot 0.9.66 every character in a save carried the game's whole
 * recipe book and every motif chapter, each with a "known" flag. On a real
 * account of twenty characters that was 50 of the save's 88 MB (81,700
 * recipe records for 4,085 recipes, of which the characters knew 4,967 in
 * all), and a save that large takes the game seconds to write at logout:
 * closed in those seconds, it is cut short.
 *
 * Snapshot 0.9.67 writes each book once and, on a character, only what the
 * character knows:
 *
 * | In the save | Holds |
 * | --- | --- |
 * | `recipeBook` (account) | The recipe lists as the game has them now: name, kind, and each recipe's name, quality, result item id and, once any character has known it, its ingredients |
 * | `motifBook` (account) | Every motif style any character lists, by name, with its chapters' names and book ids |
 * | `recipesKnown` (character) | Result item ids of the recipes it knows |
 * | `motifStyles` (character) | The styles its Lore Library lists, in the game's order. A character can list a collection the others do not |
 * | `motifsKnown` (character) | Book ids of the chapters it has read |
 *
 * This module puts them back together, before the save is validated, into
 * the lists the rest of Nirnside reads (`recipeLists`, `motifs`). Checked
 * on that real save: compacted by the addon's own code and expanded here,
 * it imports to the very same database.
 *
 * A save can hold both shapes. The addon gives up a character's full lists
 * only when they match the book entry for entry, so a character last saved
 * on another patch keeps its own until it logs in, and is left as it is.
 */
type Raw = Record<string, unknown>;

const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const numbers = (v: unknown): Set<number> => new Set(list(v).filter((n): n is number => typeof n === "number"));

/** The recipe lists as one character has them: the book's, marked with what it knows. */
function recipeListsFor(book: unknown[], known: Set<number>): Raw[] {
  return book.filter(isObject).map((entry) => {
    const recipes = list(entry.recipes)
      .filter(isObject)
      .map((r) => {
        const has = typeof r.resultItemId === "number" && known.has(r.resultItemId);
        // As the game does it: ingredients are named only where the recipe is known.
        const { ingredients, ...rest } = r;
        return has && ingredients !== undefined ? { ...rest, known: true, ingredients } : { ...rest, known: has };
      });
    return {
      name: entry.name,
      kind: entry.kind,
      known: recipes.filter((r) => r.known).length,
      total: recipes.length,
      recipes,
    };
  });
}

/** The motif styles one character lists, in its order, with the chapters it has read. */
function motifsFor(book: unknown[], styles: unknown[], known: Set<number>): Raw[] {
  const byName = new Map<string, Raw>();
  for (const s of book) if (isObject(s) && typeof s.name === "string") byName.set(s.name, s);
  const out: Raw[] = [];
  for (const name of styles) {
    const style = typeof name === "string" ? byName.get(name) : undefined;
    if (!style) continue;
    const chapters = list(style.chapters)
      .filter(isObject)
      .map((ch) => ({ ...ch, known: typeof ch.bookId === "number" && known.has(ch.bookId) }));
    out.push({ name: style.name, known: chapters.filter((c) => c.known).length, total: chapters.length, chapters });
  }
  return out;
}

/**
 * Give every character that carries only its knowledge the full lists
 * again, in place, and take the books and the short fields out: after this
 * the payload is in the one shape the schema knows. A character that still
 * has its own lists is not touched.
 */
export function expandSharedBooks(account: Raw): void {
  const recipeBook = list(account.recipeBook);
  const motifBook = list(account.motifBook);
  for (const group of [account.characters, account.archivedCharacters]) {
    for (const c of list(group)) {
      if (!isObject(c)) continue;
      if (c.recipesKnown !== undefined && list(c.recipeLists).length === 0) {
        c.recipeLists = recipeListsFor(recipeBook, numbers(c.recipesKnown));
      }
      if (c.motifStyles !== undefined && list(c.motifs).length === 0) {
        c.motifs = motifsFor(motifBook, list(c.motifStyles), numbers(c.motifsKnown));
      }
      delete c.recipesKnown;
      delete c.motifStyles;
      delete c.motifsKnown;
    }
  }
  delete account.recipeBook;
  delete account.motifBook;
}
