import type { SavedRules } from "../snapshot/schema";
import type { FactSource } from "./addons";
import { CONSTELLATIONS, CP_CAP, CP_PER_CONSTELLATION, SLOTS_PER_CONSTELLATION, findConstellation, type Constellation } from "./champion";
import { COMPANION_MAX_LEVEL } from "./companions";
import { MAX_ABILITY_RANK, SKYSHARDS_PER_POINT } from "./skills";
import { TRAIT_CHANGE_CRYSTALS } from "./transmute";

/**
 * The game's caps, timers and costs, from the game first.
 *
 * Snapshot 0.9.47+ saves the game's own numbers on every save, read where
 * the game's UI reads them (ESOUI API 101051, esoui/esoui 12.1.7):
 *
 * | Rule | Game call |
 * | --- | --- |
 * | Level cap | `GetMaxLevel` |
 * | Champion points per constellation | `GetMaxSpendableChampionPointsInAttribute` |
 * | Champion cap | the per-constellation cap, times the three constellations |
 * | Champion bar slots | `GetRequiredChampionDisciplineIdForSlot` over the champion bar |
 * | Ability ranks | `MAX_RANKS_PER_ABILITY` |
 * | Skyshards per point | `NUM_PARTIAL_SKILL_POINTS_FOR_FULL` |
 * | Companion level cap | `GetNumExperiencePointsInCompanionLevel` |
 * | Rapport range | `GetMinimumRapport`, `GetMaximumRapport` |
 * | Trait change cost | `GetItemRetraitCost` |
 * | Daily and weekly reset | `GetTimedActivityTypeResetTimeS` |
 * | Currency caps | `GetMaxPossibleCurrency` |
 *
 * The reference values (each module's constant) answer only until a save
 * brings the game's, and every answer says which one it is.
 *
 * Three answers the game gave were not what they were taken for. Two real
 * saves (two accounts, EU, API 101051, December 2026) carry the same three:
 *
 * - `championCap` 160. Snapshot up to 0.9.65 read it from
 *   `GetChampionPointsPlayerProgressionCap`, which is the Champion rank gear
 *   and level filters stop at (the game uses it in the guild store's, Group
 *   Finder's and Guild Finder's level ranges), not what can be earned. That
 *   field is no longer read; the cap is the game's own per-constellation
 *   cap for each of the three constellations (1,200 each, 3,600).
 * - `companionMaxLevel` 1, with no skill slots. The game's companion window
 *   asks `GetNumExperiencePointsInCompanionLevel` for the companion that is
 *   out (companion_manager.lua); at a save it answered nothing for level 2.
 *   A cap below 2 is no answer, so the reference stands. Snapshot 0.9.66
 *   leaves the field out then, and keeps a cap it did read once.
 * - `dailyResetAt` 0. The game has no reset time for the daily kind of timed
 *   activity on this patch; it still gives the weekly one (a Tuesday,
 *   03:00 UTC on EU). The megaserver's reference hour (daily-reset.ts) stays
 *   the reset hour, and where the weekly reset the game gave falls on that
 *   same hour the game has confirmed it: the source is then the game. A
 *   weekly reset on another hour changes nothing and leaves it a reference.
 */

export interface GameRules {
  maxLevel: number;
  championCap: number;
  championPerConstellation: number;
  championSlots: Record<Constellation, number>;
  maxAbilityRank: number;
  skyshardsPerPoint: number;
  companionMaxLevel: number;
  /** Skill slots a companion has at each level, from level 1. Empty until the game reports it. */
  companionSlotsByLevel: number[];
  rapport: { min: number | null; max: number | null };
  retraitCost: number;
  /** When the daily activities reset, in unix seconds, as of the save. Null until the game reports it. */
  dailyResetAt: number | null;
  weeklyResetAt: number | null;
  /** The most of a currency that can be held, by wallet key. Only what the game reported. */
  currencyCaps: Record<string, number>;
  /** Where each value came from: the game, or the reference. */
  source: Record<RuleKey, FactSource>;
}

export type RuleKey =
  | "maxLevel"
  | "championCap"
  | "championPerConstellation"
  | "championSlots"
  | "maxAbilityRank"
  | "skyshardsPerPoint"
  | "companionMaxLevel"
  | "retraitCost"
  | "dailyResetAt";

/** Reference values, used only until a save carries the game's. Sources are in each module. */
export const REFERENCE_RULES = {
  maxLevel: 50,
  championCap: CP_CAP,
  championPerConstellation: CP_PER_CONSTELLATION,
  championSlots: { Craft: SLOTS_PER_CONSTELLATION, Warfare: SLOTS_PER_CONSTELLATION, Fitness: SLOTS_PER_CONSTELLATION },
  maxAbilityRank: MAX_ABILITY_RANK,
  skyshardsPerPoint: SKYSHARDS_PER_POINT,
  companionMaxLevel: COMPANION_MAX_LEVEL,
  retraitCost: TRAIT_CHANGE_CRYSTALS,
} as const;

const positive = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

export function readRules(
  saved: SavedRules | null | undefined,
  /** The megaserver's reference reset hour (UTC), for the game's weekly reset to confirm. */
  referenceResetHourUtc?: number | null,
): GameRules {
  const s = saved ?? {};
  const source = {} as Record<RuleKey, FactSource>;
  function pick<K extends RuleKey>(key: K, game: number | null | undefined, ref: number): number {
    if (positive(game)) {
      source[key] = "game";
      return game;
    }
    source[key] = "reference";
    return ref;
  }

  const slots: Record<Constellation, number> = { ...REFERENCE_RULES.championSlots };
  const gameSlots = (s.championSlots ?? []).filter((d) => findConstellation(d.name ?? "") && d.slots > 0);
  for (const d of gameSlots) slots[findConstellation(d.name ?? "")!] = d.slots;
  source.championSlots = gameSlots.length === 3 ? "game" : "reference";

  const dailyResetAt = positive(s.dailyResetAt) ? s.dailyResetAt : null;
  const weeklyResetAt = positive(s.weeklyResetAt) ? s.weeklyResetAt : null;
  const weeklyHour = resetHourFromGame(weeklyResetAt);
  source.dailyResetAt =
    dailyResetAt || (weeklyHour != null && referenceResetHourUtc != null && weeklyHour === referenceResetHourUtc) ? "game" : "reference";

  // What can be earned: the game's cap for one constellation, for each of the three.
  const championPerConstellation = pick("championPerConstellation", s.championPerConstellation, REFERENCE_RULES.championPerConstellation);
  source.championCap = source.championPerConstellation;
  const championCap = source.championCap === "game" ? championPerConstellation * CONSTELLATIONS.length : REFERENCE_RULES.championCap;

  // A companion level cap below 2 is the game not answering.
  const companionCap = positive(s.companionMaxLevel) && s.companionMaxLevel > 1 ? s.companionMaxLevel : null;

  return {
    maxLevel: pick("maxLevel", s.maxLevel, REFERENCE_RULES.maxLevel),
    championCap,
    championPerConstellation,
    championSlots: slots,
    maxAbilityRank: pick("maxAbilityRank", s.maxAbilityRank, REFERENCE_RULES.maxAbilityRank),
    skyshardsPerPoint: pick("skyshardsPerPoint", s.skyshardsPerPoint, REFERENCE_RULES.skyshardsPerPoint),
    companionMaxLevel: pick("companionMaxLevel", companionCap, REFERENCE_RULES.companionMaxLevel),
    companionSlotsByLevel: companionCap ? (s.companionSlotsByLevel ?? []) : [],
    rapport: { min: s.rapportMin ?? null, max: s.rapportMax ?? null },
    retraitCost: pick("retraitCost", s.retraitCost, REFERENCE_RULES.retraitCost),
    dailyResetAt,
    weeklyResetAt,
    currencyCaps: s.currencyCaps ?? {},
    source,
  };
}

/** The hour (UTC) the game's daily reset falls on, from the reset time it reported. */
export function resetHourFromGame(resetAt: number | null | undefined): number | null {
  if (!positive(resetAt)) return null;
  return Math.floor((resetAt % 86_400) / 3_600);
}
