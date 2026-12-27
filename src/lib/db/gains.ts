import { getDb, rememberData } from "./index";
import type { LineRanks, RankGain } from "../progress/gains";

/** How many level-ups are kept. Older ones fall off the end. */
const KEEP = 600;

/** Every stored character's line ranks, from the roster summary, as they stand before an import. */
export function previousLineRanks(): LineRanks[] {
  try {
    const rows = getDb().prepare("SELECT id, lines FROM characters").all() as { id: string; lines: string | null }[];
    return rows.map((row) => {
      let lines: { name: string; rank: number }[] = [];
      try {
        const parsed = JSON.parse(row.lines ?? "[]") as { name?: string; rank?: number }[];
        lines = parsed.filter((l) => typeof l?.name === "string").map((l) => ({ name: l.name as string, rank: Number(l.rank) || 0 }));
      } catch {
        lines = [];
      }
      return { id: row.id, lines };
    });
  } catch {
    return [];
  }
}

/** Keep the level-ups an import found. Part of what Nirnside has learned: an import never clears it. */
export function recordRankGains(gains: RankGain[]): void {
  if (gains.length === 0) return;
  const db = getDb();
  const ins = db.prepare("INSERT INTO rank_gains (characterId, line, fromRank, toRank, at) VALUES (?, ?, ?, ?, ?)");
  for (const g of gains) ins.run(g.characterId, g.line, g.fromRank, g.toRank, g.at);
  db.prepare("DELETE FROM rank_gains WHERE id NOT IN (SELECT id FROM rank_gains ORDER BY at DESC, id DESC LIMIT ?)").run(KEEP);
}

/** The latest level-ups, newest first. */
export function recentRankGains(limit = 40): RankGain[] {
  return rememberData(`gains:recent:${limit ?? ""}`, () => readRecentRankGains(limit));
}

function readRecentRankGains(limit = 40): RankGain[] {
  try {
    return getDb()
      .prepare("SELECT characterId, line, fromRank, toRank, at FROM rank_gains ORDER BY at DESC, id DESC LIMIT ?")
      .all(limit) as RankGain[];
  } catch {
    return [];
  }
}
