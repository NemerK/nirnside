/**
 * Companions (Update 30, 2021). Sources: UESP Online:Rapport and the ZOS
 * "Companions System Guide".
 *
 * - NPC allies that fight beside a character, level 1 to 20 from combat
 *   experience. Their progress, skill lines, bar and gear are shared by
 *   every character on the account.
 * - One ability bar: five abilities and an ultimate (the ultimate slot
 *   opens at level 20). Abilities cost no skill points and never rank up
 *   or morph.
 * - Skill lines: their own three class lines (themed on a player class),
 *   weapon lines (from the weapons they carry), armor lines (only while
 *   wearing five or more pieces of that weight), guild lines (from those
 *   guilds' dailies), and a racial line with no actives.
 * - Companion gear is its own item category, with its own traits.
 * - Rapport (from hate to love) changes their dialogue and quests, not
 *   their fighting.
 *
 * What is shared and what is each character's own is the game's own help
 * text (Help, Companions): "Your companion's level and combat selections
 * carry across all characters. Quest completion, rapport, costume, and
 * mount overrides are determined separately for each player character."
 * So level, skill lines, bar and gear are read once for the account, and
 * the introductory quest, rapport, costume and mount per character.
 *
 * Keepsakes (Collections, Upgrades, Companion Keepsakes) are account-wide
 * collectibles the game marks `SPECIALIZED_COLLECTIBLE_TYPE_KEEPSAKE`;
 * each grants its companion's non-combat perk without the companion out
 * (UESP Online:Rapport, "Companion Perk (and Keepsake effect)"; ESO-Hub companion guide). The API has no link
 * from a keepsake to its companion, so `keepsakeMatch` goes by the surest
 * thing the game says (the perk's ability id if the keepsake carries it,
 * then the perk quoted in its description, then the companion's name) and
 * leaves a keepsake unmatched rather than guess. The perk comes from the
 * save for every companion (addon 0.9.53+), so this needs no catalog scan.
 *
 * A companion's details (race, perk, recruiting quest, where the game
 * says it comes from) are the Catalog addon's reading of
 * `GetCompanionRace`, `GetCompanionPassivePerkAbilityId`,
 * `GetCompanionIntroQuestId` and `GetCollectibleHint` (0.2.14+).
 */

export const COMPANION_MAX_LEVEL = 20;
export const COMPANION_ULTIMATE_LEVEL = 20;
export const COMPANION_BAR_SLOTS = 5;
/** Body pieces of one weight a companion must wear for that armor line to level. */
export const COMPANION_ARMOR_LINE_PIECES = 5;

/** The player class each companion's class lines are themed on (UESP Online:Rapport). */
export const COMPANION_THEME: Record<string, string> = {
  Bastian: "Dragonknight",
  Mirri: "Nightblade",
  Ember: "Sorcerer",
  Isobel: "Templar",
  Azandar: "Arcanist",
  "Sharp-as-Night": "Warden",
  Tanlorin: "Dragonknight",
  "Zerith-var": "Necromancer",
};

/**
 * How companions work, as short facts a profile can show beside any one
 * of them (the game's help text and UESP Online:Companions; see the
 * header). Kept here so no page writes its own copy.
 */
export const COMPANION_BASICS: readonly string[] = [
  `Levels 1 to ${COMPANION_MAX_LEVEL}, earned by fighting beside you. The level is shared by every character.`,
  `One bar: ${COMPANION_BAR_SLOTS} abilities and an ultimate that opens at level ${COMPANION_ULTIMATE_LEVEL}. Abilities cost no skill points, never morph, and run on cooldowns.`,
  "Three class lines of their own, plus weapon, armor, guild and racial lines that level by use.",
  `An armor line levels only while they wear ${COMPANION_ARMOR_LINE_PIECES} pieces of that weight. Companion gear is its own kind of item.`,
  "Rapport, from disdain to allied, changes what they say and opens their personal quests. It does not change how they fight, and each character has its own.",
  "Their perk works while they are out. Their keepsake makes it permanent for the whole account.",
];

export interface CompanionReading {
  name: string;
  /** Null until a save has seen this companion out (addon 0.9.43+ reads it only then). */
  level: number | null;
  maxed: boolean;
  ultimateOpen: boolean;
  rapport: string | null;
  theme: string | null;
  icon: string | null;
  /** When a save last saw it out, in unix seconds. */
  seenAt: number | null;
}

export interface CompanionInput {
  name: string;
  level?: number | null;
  rapport?: string | null;
  icon?: string | null;
  seenAt?: number | null;
}

/**
 * `maxLevel` is the game's companion level cap (rules, snapshot 0.9.47+);
 * the reference until a save carries it. The ultimate's level stays the
 * reference: the game's per-level slot counts are saved
 * (`companionSlotsByLevel`) but which slot is the ultimate isn't confirmed.
 */
export function readCompanion(c: CompanionInput, maxLevel: number = COMPANION_MAX_LEVEL): CompanionReading {
  const level = c.level ?? null;
  const theme = Object.entries(COMPANION_THEME).find(([n]) => c.name.toLowerCase().startsWith(n.toLowerCase()))?.[1] ?? null;
  return {
    name: c.name,
    level,
    maxed: level != null && level >= maxLevel,
    ultimateOpen: level != null && level >= COMPANION_ULTIMATE_LEVEL,
    rapport: c.rapport ?? null,
    theme,
    icon: c.icon ?? null,
    seenAt: c.seenAt ?? null,
  };
}

/**
 * The account's companions (addon 0.9.43+): every owned one, read through
 * the model. Progress is shared by every character, so these belong to the
 * account, not to a character.
 */
export function readAccountCompanions(
  rows: readonly (CompanionInput & { owned?: boolean | null })[],
  maxLevel: number = COMPANION_MAX_LEVEL,
): CompanionReading[] {
  return rows.filter((r) => r.owned !== false).map((r) => readCompanion(r, maxLevel));
}

// ---------------------------------------------------------------------
// The companion guide: what the game says a companion is, what the
// account has made of them, and what is each character's own.
// ---------------------------------------------------------------------

export interface CompanionFact {
  collectibleId: number;
  name: string;
  description?: string | null;
  /** The game's line on how to get them. */
  hint?: string | null;
  icon?: string | null;
  race?: string | null;
  gender?: string | null;
  /** On sale in the Crown Store at the scan. */
  purchasable?: boolean | null;
  perk?: { abilityId: number; name?: string | null; description?: string | null; icon?: string | null } | null;
  introQuest?: { questId: number; name?: string | null; zone?: string | null } | null;
}

export interface KeepsakeInput {
  collectibleId: number;
  name: string;
  description?: string | null;
  hint?: string | null;
  icon?: string | null;
  unlocked?: boolean | null;
  achievement?: string | null;
  /** GetCollectibleReferenceId, when the save carries it. */
  referenceId?: number | null;
}

export interface CompanionSkillLineInput {
  lineId: number;
  name: string;
  type?: string | null;
  rank?: number | null;
  active?: boolean | null;
  discovered?: boolean | null;
  abilities?: readonly {
    abilityId: number;
    name?: string | null;
    icon?: string | null;
    description?: string | null;
    unlocked?: boolean | null;
    rankRequired?: number | null;
  }[];
}

export interface AccountCompanionInput extends CompanionInput {
  collectibleId: number;
  owned?: boolean | null;
  /** The perk as the save reads it (addon 0.9.53+); the catalog's wins when both exist. */
  perk?: { abilityId: number; name?: string | null; description?: string | null; icon?: string | null } | null;
  xp?: number | null;
  xpForLevel?: number | null;
  skillLines?: readonly CompanionSkillLineInput[];
  bar?: readonly { slot: number; ultimate?: boolean | null; abilityId: number; name?: string | null; icon?: string | null }[];
  gear?: readonly { slot: string; name: string; icon?: string | null; quality?: string | null; trait?: string | null }[];
  outfit?: string | null;
}

export interface CharacterCompanionInput {
  collectibleId?: number | null;
  name: string;
  rapport?: string | null;
  rapportValue?: number | null;
  rapportDescription?: string | null;
  introQuestDone?: boolean | null;
  costume?: string | null;
  mount?: string | null;
  seenAt?: number | null;
}

/** One character's own side of a companion. */
export interface CompanionOnCharacter {
  characterId: string;
  character: string;
  /** Null when the save is older than addon 0.9.51 and didn't ask. */
  introQuestDone: boolean | null;
  rapport: string | null;
  rapportValue: number | null;
  rapportDescription: string | null;
  costume: string | null;
  mount: string | null;
  /** When a save of this character last saw the companion out; rapport and the overrides date from then. */
  seenAt: number | null;
}

export interface CompanionProfile {
  collectibleId: number;
  name: string;
  icon: string | null;
  race: string | null;
  gender: string | null;
  description: string | null;
  /** The game's own line on where they come from. */
  source: string | null;
  /** On sale in the Crown Store at the last catalog scan. */
  purchasable: boolean;
  introQuest: { name: string | null; zone: string | null } | null;
  perk: { name: string | null; description: string | null; icon: string | null } | null;
  /** The reference class theme, until the game's own class lines are saved. */
  theme: string | null;
  owned: boolean;
  /** False for an owned companion the catalog hasn't scanned yet. */
  catalogued: boolean;
  /** Account-wide. */
  level: number | null;
  maxed: boolean;
  xp: number | null;
  xpForLevel: number | null;
  skillLines: CompanionSkillLineInput[];
  bar: NonNullable<AccountCompanionInput["bar"]>[number][];
  gear: NonNullable<AccountCompanionInput["gear"]>[number][];
  outfit: string | null;
  seenAt: number | null;
  keepsake: KeepsakeInput | null;
  /** Each character's own. */
  characters: CompanionOnCharacter[];
}

const said = (v: string | null | undefined): string | null => (v && v.trim() ? v.trim() : null);

/** The name a companion goes by in the game's own text ("Bastian" of "Bastian Hallix"). */
export function companionShortName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

/** How sure a keepsake's match to a companion is; lower is surer. */
type KeepsakeMatch = 1 | 2 | 3 | 4;

const escapeRegExp = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const keepsakeWords = (k: KeepsakeInput) => [k.name, k.description, k.hint, k.achievement].filter(Boolean).join(" \n ").toLowerCase();

/**
 * How a keepsake names a companion, surest first:
 *  1. the game ties it to the perk's ability id (`referenceId`);
 *  2. its description quotes the perk: Permanently grants the passive "<perk>" to the bearer;
 *  3. its text has the companion's name as a word ("Bastian");
 *  4. its text has a part of a hyphenated name in the possessive ("Sharp's" of Sharp-as-Night).
 * Null when nothing says so.
 */
function keepsakeMatch(
  companion: { name: string; perk?: { abilityId?: number | null; name?: string | null } | null },
  k: KeepsakeInput,
): KeepsakeMatch | null {
  const perkId = companion.perk?.abilityId;
  if (perkId != null && perkId > 0 && k.referenceId === perkId) return 1;
  const perk = said(companion.perk?.name)?.toLowerCase() ?? null;
  if (perk && (k.description ?? "").toLowerCase().includes(`"${perk}"`)) return 2;
  const words = keepsakeWords(k);
  const short = companionShortName(companion.name).toLowerCase();
  if (short.length >= 3 && new RegExp(`(^|[^a-z])${escapeRegExp(short)}([^a-z]|$)`).test(words)) return 3;
  const part = short.split("-")[0] ?? "";
  if (part !== short && part.length >= 4 && new RegExp(`(^|[^a-z])${escapeRegExp(part)}'s([^a-z]|$)`).test(words)) return 4;
  return null;
}

/**
 * The keepsake that belongs to a companion, by the surest thing the game
 * says (see `keepsakeMatch`). Null when nothing names the companion.
 */
export function keepsakeFor(
  companion: { name: string; perk?: { abilityId?: number | null; name?: string | null } | null },
  keepsakes: readonly KeepsakeInput[],
): KeepsakeInput | null {
  let best: { k: KeepsakeInput; rank: KeepsakeMatch } | null = null;
  for (const k of keepsakes) {
    const rank = keepsakeMatch(companion, k);
    if (rank != null && (!best || rank < best.rank)) best = { k, rank };
  }
  return best?.k ?? null;
}

/**
 * Every companion's keepsake at once. The surest matches are settled
 * first, so a keepsake that quotes one companion's perk is never taken by
 * another whose name merely appears in its story.
 */
export function assignKeepsakes(
  companions: readonly { id: number; name: string; perk?: { abilityId?: number | null; name?: string | null } | null }[],
  keepsakes: readonly KeepsakeInput[],
): Map<number, KeepsakeInput> {
  const out = new Map<number, KeepsakeInput>();
  const taken = new Set<number>();
  for (const rank of [1, 2, 3, 4] as const) {
    for (const c of companions) {
      if (out.has(c.id)) continue;
      const k = keepsakes.find((x) => !taken.has(x.collectibleId) && keepsakeMatch(c, x) === rank);
      if (k) {
        out.set(c.id, k);
        taken.add(k.collectibleId);
      }
    }
  }
  return out;
}

/**
 * A keepsake's description is a story followed by the one line that
 * matters, in its own paragraph ("Permanently grants the passive ..."):
 * split so a page can lead with what it grants. No such paragraph, no grant.
 */
export function keepsakeText(description: string | null | undefined): { grants: string | null; story: string | null } {
  const paragraphs = (description ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const at = paragraphs.findIndex((p) => /\bgrants\b/i.test(p));
  if (at < 0) return { grants: null, story: paragraphs.join("\n\n") || null };
  return { grants: paragraphs[at], story: paragraphs.filter((_, i) => i !== at).join("\n\n") || null };
}

/** Where a companion stands for the account. */
export type CompanionProgress = "incomplete" | "complete" | "unrecruited";

/**
 * Complete means recruited, at the level cap, and its keepsake unlocked
 * (when the save knows of one). A recruited companion whose level no save
 * has read yet counts as not complete: there is still something to do.
 */
export function companionProgress(c: {
  owned: boolean;
  maxed: boolean;
  keepsake?: { unlocked?: boolean | null } | null;
}): CompanionProgress {
  if (!c.owned) return "unrecruited";
  return c.maxed && (!c.keepsake || c.keepsake.unlocked === true) ? "complete" : "incomplete";
}

/** The filters a list of companions offers, most useful first. */
export const COMPANION_FILTERS = [
  { id: "incomplete", label: "Not complete", title: "Recruited, but below the level cap, keepsake not unlocked, or not read yet" },
  { id: "complete", label: "Complete", title: "At the level cap with the keepsake unlocked" },
  { id: "keepsake", label: "Keepsake missing", title: "Recruited, keepsake not unlocked" },
  { id: "unread", label: "Not read yet", title: "Recruited, but no save has had them out" },
  { id: "unrecruited", label: "Not recruited" },
];

/** Which of `COMPANION_FILTERS` a companion belongs under. */
export function companionTags(c: {
  owned: boolean;
  maxed: boolean;
  level: number | null;
  keepsake?: { unlocked?: boolean | null } | null;
}): string[] {
  const tags: string[] = [companionProgress(c)];
  if (c.owned && c.keepsake && c.keepsake.unlocked !== true) tags.push("keepsake");
  if (c.owned && c.level == null) tags.push("unread");
  return tags;
}

const PROGRESS_ORDER: Record<CompanionProgress, number> = { incomplete: 0, complete: 1, unrecruited: 2 };

export interface CompanionGuideInput {
  catalog: readonly CompanionFact[];
  account: readonly AccountCompanionInput[];
  keepsakes: readonly KeepsakeInput[];
  characters: readonly { id: string; name: string; companions?: readonly CharacterCompanionInput[] }[];
  maxLevel?: number;
}

export interface CompanionGuide {
  companions: CompanionProfile[];
  /** Keepsakes no companion's text claims. */
  looseKeepsakes: KeepsakeInput[];
  keepsakes: { total: number; unlocked: number };
}

/**
 * Every companion the catalog or the account knows, the ones with something
 * left to do first, each with
 * its account-wide progress, its keepsake and each character's own side.
 */
export function readCompanionGuide(input: CompanionGuideInput): CompanionGuide {
  const maxLevel = input.maxLevel ?? COMPANION_MAX_LEVEL;
  const accountById = new Map(input.account.map((a) => [a.collectibleId, a]));
  const factById = new Map(input.catalog.map((f) => [f.collectibleId, f]));
  const ids = [...new Set([...input.catalog.map((f) => f.collectibleId), ...input.account.map((a) => a.collectibleId)])];
  const perkOf = (id: number) => factById.get(id)?.perk ?? accountById.get(id)?.perk ?? null;
  const nameOf = (id: number) => factById.get(id)?.name ?? accountById.get(id)?.name ?? "Companion";
  const keepsakeOf = assignKeepsakes(ids.map((id) => ({ id, name: nameOf(id), perk: perkOf(id) })), input.keepsakes);
  const used = new Set([...keepsakeOf.values()].map((k) => k.collectibleId));

  const companions = ids.map((id): CompanionProfile => {
    const fact = factById.get(id);
    const mine = accountById.get(id);
    const name = fact?.name ?? mine?.name ?? "Companion";
    const reading = readCompanion({ name, level: mine?.level, icon: mine?.icon, seenAt: mine?.seenAt }, maxLevel);
    const keepsake = keepsakeOf.get(id) ?? null;
    const perk = perkOf(id);
    const characters = input.characters.flatMap((c): CompanionOnCharacter[] => {
      const row = (c.companions ?? []).find((r) =>
        r.collectibleId != null ? r.collectibleId === id : r.name.toLowerCase() === name.toLowerCase(),
      );
      if (!row) return [];
      return [
        {
          characterId: c.id,
          character: c.name,
          introQuestDone: row.introQuestDone ?? null,
          rapport: said(row.rapport),
          rapportValue: row.rapportValue ?? null,
          rapportDescription: said(row.rapportDescription),
          costume: said(row.costume),
          mount: said(row.mount),
          seenAt: row.seenAt ?? null,
        },
      ];
    });
    return {
      collectibleId: id,
      name,
      icon: said(fact?.icon) ?? said(mine?.icon),
      race: said(fact?.race),
      gender: said(fact?.gender),
      description: said(fact?.description),
      source: said(fact?.hint),
      purchasable: fact?.purchasable === true,
      introQuest: fact?.introQuest ? { name: said(fact.introQuest.name), zone: said(fact.introQuest.zone) } : null,
      perk: perk ? { name: said(perk.name), description: said(perk.description), icon: said(perk.icon) } : null,
      theme: reading.theme,
      owned: mine?.owned === true,
      catalogued: !!fact,
      level: reading.level,
      maxed: reading.maxed,
      xp: mine?.xp ?? null,
      xpForLevel: mine?.xpForLevel ?? null,
      skillLines: [...(mine?.skillLines ?? [])],
      bar: [...(mine?.bar ?? [])].sort((a, b) => a.slot - b.slot),
      gear: [...(mine?.gear ?? [])],
      outfit: said(mine?.outfit),
      seenAt: mine?.seenAt ?? null,
      keepsake,
      characters,
    };
  });
  // What still needs doing leads: recruited and not complete, then complete, then not recruited.
  companions.sort((a, b) => PROGRESS_ORDER[companionProgress(a)] - PROGRESS_ORDER[companionProgress(b)] || a.name.localeCompare(b.name));
  return {
    companions,
    looseKeepsakes: input.keepsakes.filter((k) => !used.has(k.collectibleId)),
    keepsakes: { total: input.keepsakes.length, unlocked: input.keepsakes.filter((k) => k.unlocked === true).length },
  };
}
