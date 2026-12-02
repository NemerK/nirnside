/**
 * Where a character's skill points came from.
 *
 * Sources.
 *
 * | Fact | Where it comes from | Trust |
 * | --- | --- | --- |
 * | Earned in all: spent plus unspent | Snapshot 0.9.57+: the game's skills data (`GetNumPointsAllocated` per skill line, Class Mastery left out) and `GetAvailableSkillPoints` | game |
 * | From levels | `GetSkillPointsAwardedForLevel` for every level, from the save's rules | game |
 * | From skyshards | `skyshards.ts` | game |
 * | From Alliance War rank: one for each rank, 50 ranks | UESP, Online:Skills, "Ranking up in the Alliance War (50 Skill Points)" | reference |
 * | From quests | `skill-point-quests.ts` (UESP's list), each checked by quest id against the character's completed quests (`GetNextCompletedQuestId`) | reference |
 *
 * The earned total is the check on the rest: what the sources add up to
 * is set beside it, and the difference is shown as not placed, never
 * hidden. Not placed today: public dungeon group events and anything the
 * quest list misses (UESP counts 579 skill points in all; see the limits
 * in `skill-point-quests.ts`), and the optional Folium Discognitum (2).
 */

import { SKILL_POINT_QUESTS, type SkillPointQuestKind } from "./skill-point-quests";

export const ALLIANCE_RANKS = 50;

export interface SkillPointFacts {
  level?: number | null;
  /** Unspent. */
  skillPoints?: number | null;
  skillPointsSpent?: number | null;
  avaRank?: number | null;
  completedQuests?: readonly number[] | null;
}

export interface SkillPointSource {
  id: "levels" | "skyshards" | "rank" | "quests";
  label: string;
  /** Null when the save does not say. */
  points: number | null;
  /** Everything this source can give; null when not known. */
  of: number | null;
  trust: "game" | "reference";
}

export interface SkillPointQuest {
  id: number | null;
  name: string;
  zone: string;
  kind: SkillPointQuestKind;
  /** Null when it cannot be checked: no id on UESP, an id two quests share, or no save. */
  done: boolean | null;
}

export interface SkillPointQuestGroup {
  name: string;
  done: number;
  /** Quests that can be checked. */
  total: number;
  /** What is left first, then what cannot be checked, then what is done. */
  quests: SkillPointQuest[];
}

export interface SkillPointReading {
  /** Spent plus unspent, the game's own count; null before Snapshot 0.9.57. */
  earned: number | null;
  sources: SkillPointSource[];
  /** What the sources that are known add up to. */
  placed: number;
  /** Earned minus placed; null unless the total and every source are known. */
  unplaced: number | null;
  /** False when this character's completed quests are not in its save. */
  questsRead: boolean;
  groups: SkillPointQuestGroup[];
}

/** A wiki page name without its "(quest)" style suffix. */
export function questName(page: string): string {
  return page.replace(/\s+\((?:quest|Solo Dungeon)\)$/, (m) => (m.includes("Solo") ? " (solo)" : ""));
}

function groupOf(kind: SkillPointQuestKind, zone: string): string {
  if (kind === "m") return "Main Quest";
  if (kind === "d" || kind === "x") return "Dungeons";
  // UESP files the guild storylines by guild: the Thieves Guild's carry no zone, the Dark Brotherhood's are on the Gold Coast.
  if (kind === "g") return zone ? "Dark Brotherhood" : "Thieves Guild";
  return zone || "Elsewhere";
}

const SHARED_IDS = (() => {
  const seen = new Map<number, number>();
  for (const [id] of SKILL_POINT_QUESTS) if (id != null) seen.set(id, (seen.get(id) ?? 0) + 1);
  return new Set([...seen].filter(([, n]) => n > 1).map(([id]) => id));
})();

const QUEST_ORDER = (q: SkillPointQuest) => (q.done === false ? 0 : q.done == null ? 1 : 2);

export function readSkillPoints(
  facts: SkillPointFacts,
  rules: { skillPointsByLevel?: readonly number[] | null },
  skyshards: { known: boolean; points: number; pointsTotal: number },
): SkillPointReading {
  const earned = facts.skillPointsSpent != null && facts.skillPoints != null ? facts.skillPointsSpent + facts.skillPoints : null;
  const questsRead = Array.isArray(facts.completedQuests);
  const completed = new Set(facts.completedQuests ?? []);

  const groups = new Map<string, SkillPointQuest[]>();
  for (const [id, page, kind, zone] of SKILL_POINT_QUESTS) {
    const checkable = id != null && !SHARED_IDS.has(id);
    const quest: SkillPointQuest = { id, name: questName(page), zone, kind, done: questsRead && checkable ? completed.has(id!) : null };
    const key = groupOf(kind, zone);
    groups.set(key, [...(groups.get(key) ?? []), quest]);
  }
  const list = [...groups.entries()]
    .map(([name, quests]) => ({
      name,
      done: quests.filter((q) => q.done === true).length,
      total: quests.filter((q) => q.done != null).length,
      quests: [...quests].sort((a, b) => QUEST_ORDER(a) - QUEST_ORDER(b) || a.name.localeCompare(b.name)),
    }))
    // What still needs doing leads: groups with quests left, fewest left first; finished groups last.
    .sort((a, b) => Number(a.done >= a.total) - Number(b.done >= b.total) || a.total - a.done - (b.total - b.done) || a.name.localeCompare(b.name));

  const byLevel = rules.skillPointsByLevel ?? null;
  const levels = byLevel && facts.level != null ? byLevel.slice(0, facts.level).reduce((n, p) => n + p, 0) : null;
  const checkable = SKILL_POINT_QUESTS.filter(([id]) => id != null && !SHARED_IDS.has(id)).length;
  const sources: SkillPointSource[] = [
    { id: "levels", label: "Levels", points: levels, of: byLevel ? byLevel.reduce((n, p) => n + p, 0) : null, trust: "game" },
    { id: "skyshards", label: "Skyshards", points: skyshards.known ? skyshards.points : null, of: skyshards.pointsTotal || null, trust: "game" },
    { id: "rank", label: "Alliance War rank", points: facts.avaRank != null ? Math.min(facts.avaRank, ALLIANCE_RANKS) : null, of: ALLIANCE_RANKS, trust: "reference" },
    { id: "quests", label: "Quests", points: questsRead ? list.reduce((n, g) => n + g.done, 0) : null, of: checkable, trust: "reference" },
  ];
  const placed = sources.reduce((n, s) => n + (s.points ?? 0), 0);
  return { earned, sources, placed, unplaced: earned != null && sources.every((s) => s.points != null) ? earned - placed : null, questsRead, groups: list };
}

export const SKILL_QUEST_FILTERS = [
  { id: "left", label: "Quests left" },
  { id: "done", label: "Complete" },
];
