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
 * | From quests | `skill-point-quests.ts`, each checked by quest id against the character's completed quests (`GetNextCompletedQuestId`) | reference |
 * | From group dungeons | `skill-point-dungeons.ts`: each dungeon's story quest, by quest id | reference |
 * | From public dungeons and Maelstrom Arena | `skill-point-dungeons.ts`: the group event's achievement, by achievement id against what the character has completed (`IsAchievementComplete` at that character's logout) | reference |
 *
 * The earned total is the check on the rest: what the sources add up to
 * is set beside it, and the difference is shown as not placed, never
 * hidden. On the real character the lists were checked against, nothing
 * is left over. What can still be not placed: the Folium Discognitum (2,
 * a reward choice at the end of the Mages Guild's story; no save records
 * the choice) and a tutorial's point on a character with no tutorial
 * quest completed. Urich's Skill Point Finder infers both from what is
 * left over; Nirnside shows what is left over.
 */

import { GROUP_DUNGEONS, MAELSTROM_ARENA, PUBLIC_DUNGEONS } from "./skill-point-dungeons";
import { SKILL_POINT_QUESTS, TUTORIAL_QUESTS, type SkillPointQuestKind } from "./skill-point-quests";

export const ALLIANCE_RANKS = 50;

export interface SkillPointFacts {
  level?: number | null;
  /** Unspent. */
  skillPoints?: number | null;
  skillPointsSpent?: number | null;
  avaRank?: number | null;
  completedQuests?: readonly number[] | null;
  /** Achievements this character has completed; null when no save lists them. */
  completedAchievements?: readonly number[] | null;
}

export type SkillPointSourceId = "levels" | "skyshards" | "rank" | "quests" | "group" | "public" | "arena";

export interface SkillPointSource {
  id: SkillPointSourceId;
  label: string;
  /** Null when the save does not say. */
  points: number | null;
  /** Everything this source can give; null when not known. */
  of: number | null;
  trust: "game" | "reference";
}

export interface SkillPointQuest {
  /** Null when the quest is one of several ids that cannot be told apart. */
  id: number | null;
  name: string;
  zone: string;
  kind: SkillPointQuestKind | "t";
  /** Null when it cannot be said: no save, or `note` says why. */
  done: boolean | null;
  note?: string;
}

export interface SkillPointQuestGroup {
  name: string;
  done: number;
  /** Skill points this group can give this character; 0 when nothing can be checked. */
  total: number;
  /** What is left first, then what cannot be said, then what is done. */
  quests: SkillPointQuest[];
}

export interface DungeonPoint {
  key: string;
  /** The dungeon. */
  name: string;
  zone: string;
  /** What gives the point: the story quest, or the group event's achievement. */
  what: string;
  /** Null when no save says. */
  done: boolean | null;
}

export interface DungeonList {
  /** False when the save this needs has not been read for the character. */
  read: boolean;
  done: number;
  total: number;
  /** What is left first, then by name. */
  rows: DungeonPoint[];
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
  dungeons: { group: DungeonList; public: DungeonList; arena: DungeonPoint };
}

/** A wiki page name without its "(quest)" suffix. */
export function questName(page: string): string {
  return page.replace(/\s+\(quest\)$/, "");
}

function groupOf(kind: SkillPointQuestKind, zone: string): string {
  if (kind === "m") return "Main Quest";
  // UESP files the guild storylines by guild: the Thieves Guild's carry no zone, the Dark Brotherhood's are on the Gold Coast.
  if (kind === "g") return zone ? "Dark Brotherhood" : "Thieves Guild";
  return zone || "Elsewhere";
}

const LEFT_FIRST = (done: boolean | null) => (done === false ? 0 : done == null ? 1 : 2);

function dungeonList(read: boolean, rows: DungeonPoint[]): DungeonList {
  return {
    read,
    done: rows.filter((r) => r.done === true).length,
    total: rows.length,
    rows: [...rows].sort((a, b) => LEFT_FIRST(a.done) - LEFT_FIRST(b.done) || a.name.localeCompare(b.name)),
  };
}

export function readSkillPoints(
  facts: SkillPointFacts,
  rules: { skillPointsByLevel?: readonly number[] | null },
  skyshards: { known: boolean; points: number; pointsTotal: number },
): SkillPointReading {
  const earned = facts.skillPointsSpent != null && facts.skillPoints != null ? facts.skillPointsSpent + facts.skillPoints : null;
  const questsRead = Array.isArray(facts.completedQuests);
  const completed = new Set(facts.completedQuests ?? []);
  const achievementsRead = Array.isArray(facts.completedAchievements);
  const achieved = new Set(facts.completedAchievements ?? []);

  // A group's points are counted by quest id, so a pool of ids that cannot be named still counts right.
  const groups = new Map<string, { quests: SkillPointQuest[]; done: number }>();
  const into = (key: string) => groups.get(key) ?? groups.set(key, { quests: [], done: 0 }).get(key)!;
  const pools = new Set<string>();
  for (const [id, page, kind, zone] of SKILL_POINT_QUESTS) {
    const group = into(groupOf(kind, zone));
    if (typeof id === "number") {
      const done = questsRead ? completed.has(id) : null;
      group.quests.push({ id, name: questName(page), zone, kind, done });
      if (done) group.done += 1;
      continue;
    }
    const pool = id as readonly number[];
    const have = pool.filter((q) => completed.has(q)).length;
    const key = pool.join();
    if (questsRead && !pools.has(key)) group.done += have;
    pools.add(key);
    const settled = have === 0 || have === pool.length;
    group.quests.push({
      id: null,
      name: questName(page),
      zone,
      kind,
      done: questsRead && settled ? have > 0 : null,
      note: questsRead && !settled ? `${have} of this zone's ${pool.length} are done; UESP gives no id to tell them apart` : undefined,
    });
  }
  // The tutorials are one point between them.
  const tutorial = TUTORIAL_QUESTS.find(([id]) => completed.has(id));
  groups.set("Tutorial", {
    done: tutorial ? 1 : 0,
    quests: [
      tutorial
        ? { id: tutorial[0], name: questName(tutorial[1]), zone: tutorial[2], kind: "t", done: true }
        : { id: null, name: "A tutorial", zone: "", kind: "t", done: null, note: questsRead ? "none of the five tutorial quests is completed, and a character cannot go back to one" : undefined },
    ],
  });
  const list = [...groups.entries()]
    .map(([name, g]) => ({
      name,
      done: g.done,
      total: !questsRead ? 0 : name === "Tutorial" ? g.done : g.quests.length,
      quests: [...g.quests].sort((a, b) => LEFT_FIRST(a.done) - LEFT_FIRST(b.done) || a.name.localeCompare(b.name)),
    }))
    // What still needs doing leads: groups with quests left, fewest left first; finished groups last.
    .sort((a, b) => Number(a.done >= a.total) - Number(b.done >= b.total) || a.total - a.done - (b.total - b.done) || a.name.localeCompare(b.name));

  const group = dungeonList(
    questsRead,
    GROUP_DUNGEONS.flatMap(([name, zone, quest, what, solo]) => [
      { key: `q${quest}`, name, zone, what, done: questsRead ? completed.has(quest) : null },
      ...(solo != null ? [{ key: `q${solo}`, name: `${name} (solo)`, zone, what, done: questsRead ? completed.has(solo) : null }] : []),
    ]),
  );
  const open = dungeonList(
    achievementsRead,
    PUBLIC_DUNGEONS.map(([name, zone, achievement, what]) => ({ key: `a${achievement}`, name, zone, what, done: achievementsRead ? achieved.has(achievement) : null })),
  );
  const arena: DungeonPoint = {
    key: `a${MAELSTROM_ARENA.achievement}`,
    name: "Maelstrom Arena",
    zone: "",
    what: MAELSTROM_ARENA.name,
    done: achievementsRead ? achieved.has(MAELSTROM_ARENA.achievement) : null,
  };

  const byLevel = rules.skillPointsByLevel ?? null;
  const levels = byLevel && facts.level != null ? byLevel.slice(0, facts.level).reduce((n, p) => n + p, 0) : null;
  const sources: SkillPointSource[] = [
    { id: "levels", label: "Levels", points: levels, of: byLevel ? byLevel.reduce((n, p) => n + p, 0) : null, trust: "game" },
    { id: "skyshards", label: "Skyshards", points: skyshards.known ? skyshards.points : null, of: skyshards.pointsTotal || null, trust: "game" },
    { id: "rank", label: "Alliance War rank", points: facts.avaRank != null ? Math.min(facts.avaRank, ALLIANCE_RANKS) : null, of: ALLIANCE_RANKS, trust: "reference" },
    { id: "quests", label: "Quests", points: questsRead ? list.reduce((n, g) => n + g.done, 0) : null, of: SKILL_POINT_QUESTS.length + 1, trust: "reference" },
    { id: "group", label: "Group dungeons", points: questsRead ? group.done : null, of: group.total, trust: "reference" },
    { id: "public", label: "Public dungeons", points: achievementsRead ? open.done : null, of: open.total, trust: "reference" },
    { id: "arena", label: "Maelstrom Arena", points: achievementsRead ? Number(arena.done === true) : null, of: 1, trust: "reference" },
  ];
  const placed = sources.reduce((n, s) => n + (s.points ?? 0), 0);
  return {
    earned,
    sources,
    placed,
    unplaced: earned != null && sources.every((s) => s.points != null) ? earned - placed : null,
    questsRead,
    groups: list,
    dungeons: { group, public: open, arena },
  };
}

/** Every achievement id the reading looks at, for loading only those. */
export const SKILL_POINT_ACHIEVEMENTS: readonly number[] = [...PUBLIC_DUNGEONS.map(([, , id]) => id), MAELSTROM_ARENA.achievement];

export const SKILL_QUEST_FILTERS = [
  { id: "left", label: "Quests left" },
  { id: "done", label: "Complete" },
];

export const DUNGEON_FILTERS = [
  { id: "left", label: "Left" },
  { id: "done", label: "Done" },
];
