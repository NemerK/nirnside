import { getDb } from "./index";
import { cursesToKeep, type CurseId, type KeptCurse } from "../game/curses";
import type { SkillLine } from "../snapshot/schema";

/**
 * The last reading of each curse line a character was seen with
 * (`game/curses.ts`). Part of what Nirnside has learned: an import adds to
 * it and never clears it, so a cured character keeps showing the line as
 * it was. It belongs to one account, and leaves with a deleted character.
 */

/** Keeps what a save carries: for each character, each curse line in it. Called inside the import. */
export function keepCurses(characters: { id: string; lastSeen: number | null; skillLines: SkillLine[] }[]): void {
  const put = getDb().prepare(
    "INSERT INTO curse_records (characterId, curse, line, seenAt) VALUES (?, ?, ?, ?) ON CONFLICT(characterId, curse) DO UPDATE SET line = excluded.line, seenAt = excluded.seenAt",
  );
  for (const c of characters) {
    for (const k of cursesToKeep(c.skillLines, c.lastSeen ?? null)) put.run(c.id, k.curse, JSON.stringify(k.line), k.seenAt);
  }
}

/** What is kept for one character. */
export function keptCurses(characterId: string): KeptCurse<SkillLine>[] {
  try {
    const rows = getDb().prepare("SELECT curse, line, seenAt FROM curse_records WHERE characterId = ?").all(characterId) as {
      curse: string;
      line: string;
      seenAt: number | null;
    }[];
    const out: KeptCurse<SkillLine>[] = [];
    for (const row of rows) {
      try {
        out.push({ curse: row.curse as CurseId, line: JSON.parse(row.line) as SkillLine, seenAt: row.seenAt });
      } catch {
        /* a record that cannot be read is left out */
      }
    }
    return out;
  } catch {
    return [];
  }
}
