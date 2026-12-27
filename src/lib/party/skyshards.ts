/**
 * Loads what the Skill points page reads, once for every look: the game's
 * skyshard list from the account's save and each character's own list,
 * handed to the pure model (`game/skyshards.ts`).
 */
import { getDb, remember } from "../db";
import { gameRules } from "../db/game-knowledge";
import { getAccount } from "../db/queries";
import { SKILL_POINT_ACHIEVEMENTS, readSkillPoints, type SkillPointReading } from "../game/skill-points";
import { readSkyshards, type SkyshardReading, type SkyshardZoneFact } from "../game/skyshards";
import { roster } from "./data";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export interface SkyshardRow {
  id: string;
  name: string;
  /** Unspent skill points at the last save. */
  unspent: number | null;
  lastSeen: number | null;
  reading: SkyshardReading;
  /** Where the character's skill points came from, beside the game's own total. */
  points: SkillPointReading;
}

export interface SkyshardPageData {
  /** Whether a save has listed the game's skyshards yet (Snapshot 0.9.56+). */
  listed: boolean;
  total: number;
  zones: number;
  perPoint: number;
  rows: SkyshardRow[];
  lastSnapshot: number | null;
}

/** `only`: read just that character (their own Skill points pages). */
export function skyshardPageData(only?: string): SkyshardPageData {
  return remember(`party:skyshardPage:${only ?? ""}`, () => readSkyshardPageData(only));
}

function readSkyshardPageData(only?: string): SkyshardPageData {
  const account = safe(() => getAccount(), null);
  const index = (account?.skyshards ?? []) as SkyshardZoneFact[];
  const perPoint = safe(() => gameRules().skyshardsPerPoint, 3);
  const saved = safe(
    () =>
      getDb()
        .prepare(
          `SELECT id, json_extract(json, '$.skyshardsAcquired') AS acquired, json_extract(json, '$.skyshardsSeen') AS seen,
                  json_extract(json, '$.skyshards') AS held, json_extract(json, '$.skillPoints') AS unspent, json_extract(json, '$.lastSeen') AS lastSeen,
                  json_extract(json, '$.skillPointsSpent') AS spent, json_extract(json, '$.avaRank') AS avaRank, json_extract(json, '$.level') AS level,
                  json_extract(json, '$.completedQuests') AS quests
           FROM characters`,
        )
        .all() as {
        id: string;
        acquired: string | null;
        seen: string | null;
        held: number | null;
        unspent: number | null;
        lastSeen: number | null;
        spent: number | null;
        avaRank: number | null;
        level: number | null;
        quests: string | null;
      }[],
    [],
  );
  const byId = new Map(saved.map((r) => [r.id, r]));
  // Achievements are each character's own list; only the few that give a skill point are loaded.
  const achievementsOf = new Map<string, number[]>();
  for (const { characterId } of safe(() => getDb().prepare("SELECT DISTINCT characterId FROM character_completed_achievements").all() as { characterId: string }[], [])) {
    achievementsOf.set(characterId, []);
  }
  for (const { characterId, id } of safe(
    () =>
      getDb()
        .prepare(`SELECT characterId, id FROM character_completed_achievements WHERE id IN (${SKILL_POINT_ACHIEVEMENTS.map(() => "?").join(",")})`)
        .all(...SKILL_POINT_ACHIEVEMENTS) as { characterId: string; id: number }[],
    [],
  )) {
    achievementsOf.get(characterId)?.push(id);
  }
  const levelRule = (account as { rules?: { skillPointsByLevel?: unknown } } | null)?.rules?.skillPointsByLevel;
  const byLevel = Array.isArray(levelRule) ? (levelRule.filter((n) => typeof n === "number") as number[]) : null;
  const ids = (text: string | null): number[] | null => {
    if (text == null) return null;
    const parsed = safe(() => JSON.parse(text) as unknown, null);
    return Array.isArray(parsed) ? (parsed.filter((n) => typeof n === "number") as number[]) : null;
  };
  const rows = safe(() => roster(), [])
    .filter((c) => !c.archivedAt && (only == null || c.id === only))
    .map((c) => {
      const r = byId.get(c.id);
      const reading = readSkyshards(index, { skyshardsAcquired: ids(r?.acquired ?? null), skyshardsSeen: ids(r?.seen ?? null), skyshards: r?.held ?? null }, perPoint);
      return {
        id: c.id,
        name: c.name,
        unspent: r?.unspent ?? null,
        lastSeen: r?.lastSeen ?? null,
        reading,
        points: readSkillPoints(
          {
            level: r?.level ?? null,
            skillPoints: r?.unspent ?? null,
            skillPointsSpent: r?.spent ?? null,
            avaRank: r?.avaRank ?? null,
            completedQuests: ids(r?.quests ?? null),
            completedAchievements: achievementsOf.get(c.id) ?? null,
          },
          { skillPointsByLevel: byLevel },
          reading,
        ),
      };
    });
  const all = readSkyshards(index, {}, perPoint);
  return { listed: index.length > 0, total: all.total, zones: all.zones.length, perPoint, rows, lastSnapshot: account?.lastSnapshot ?? null };
}

/** One character's skill points, for their own pages; null when there is no such character. */
export function skillPointsFor(id: string): { row: SkyshardRow; listed: boolean } | null {
  return remember(`party:skillPointsFor:${id ?? ""}`, () => readSkillPointsFor(id));
}

function readSkillPointsFor(id: string): { row: SkyshardRow; listed: boolean } | null {
  const data = skyshardPageData(id);
  const row = data.rows[0];
  return row ? { row, listed: data.listed } : null;
}

export interface SkyshardTally {
  absorbed: number;
  total: number;
}

/**
 * Skyshards absorbed by each character, for the rosters: the count only,
 * from each save's own list. A character whose save has no list is absent
 * (not read), never zero.
 */
export function skyshardTallies(): Map<string, SkyshardTally> {
  return remember("party:skyshardTallies", () => readSkyshardTallies());
}

function readSkyshardTallies(): Map<string, SkyshardTally> {
  const out = new Map<string, SkyshardTally>();
  const index = (safe(() => getAccount(), null)?.skyshards ?? []) as SkyshardZoneFact[];
  const listed = new Set(index.flatMap((z) => z.shards.map((s) => s.id)));
  if (listed.size === 0) return out;
  const saved = safe(
    () => getDb().prepare("SELECT id, json_extract(json, '$.skyshardsAcquired') AS acquired FROM characters").all() as { id: string; acquired: string | null }[],
    [],
  );
  for (const r of saved) {
    if (r.acquired == null) continue;
    const ids = safe(() => JSON.parse(r.acquired as string) as unknown, null);
    if (!Array.isArray(ids)) continue;
    out.set(r.id, { absorbed: ids.filter((id) => typeof id === "number" && listed.has(id)).length, total: listed.size });
  }
  return out;
}
