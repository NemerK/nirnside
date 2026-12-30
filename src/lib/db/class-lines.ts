import { getDb, rememberedData } from "./index";

/**
 * The class lines each character's save shows equipped, for those who play borrowed ones (subclassing): their own
 * and the borrowed, by the game's names (game/classes.ts `equippedClassLines`, kept by the importer in its own
 * column). A character playing their own three, or whose save does not say, is not in the answer.
 */
export const getBorrowedClassLines = rememberedData("borrowedClassLines", function getBorrowedClassLines(): Map<string, { own: string[]; borrowed: string[] }> {
  const out = new Map<string, { own: string[]; borrowed: string[] }>();
  const rows = getDb().prepare("SELECT id, classLines FROM characters WHERE classLines IS NOT NULL AND classLines != 'null'").all() as { id: string; classLines: string }[];
  for (const row of rows) {
    try {
      const v = JSON.parse(row.classLines) as { own?: unknown; borrowed?: unknown } | null;
      const names = (x: unknown) => (Array.isArray(x) ? x.filter((n): n is string => typeof n === "string") : []);
      const lines = { own: names(v?.own), borrowed: names(v?.borrowed) };
      if (lines.borrowed.length > 0) out.set(row.id, lines);
    } catch {
      // A value that cannot be read says nothing.
    }
  }
  return out;
});
