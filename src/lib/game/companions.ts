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
 * from a keepsake to its companion, so `keepsakeFor` matches on the
 * game's own text and leaves a keepsake unmatched rather than guess.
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

/**
 * The keepsake that belongs to a companion, matched on the game's text:
 * the keepsake's name, description, hint or achievement names the
 * companion, or its description names the companion's perk. Null when
 * nothing says so.
 */
export function keepsakeFor(
  companion: { name: string; perk?: { name?: string | null } | null },
  keepsakes: readonly KeepsakeInput[],
): KeepsakeInput | null {
  const short = companionShortName(companion.name).toLowerCase();
  const perk = said(companion.perk?.name)?.toLowerCase() ?? null;
  // The game's own sentence on a keepsake: Permanently grants the passive "<perk>" to the bearer.
  if (perk) {
    const quoted = keepsakes.find((k) => (k.description ?? "").toLowerCase().includes(`"${perk}"`));
    if (quoted) return quoted;
  }
  const textOf = (k: KeepsakeInput) => [k.name, k.description, k.hint, k.achievement].filter(Boolean).join(" \n ").toLowerCase();
  if (short.length >= 3) {
    const byName = keepsakes.find((k) => new RegExp(`(^|[^a-z])${short.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(textOf(k)));
    if (byName) return byName;
  }
  if (perk) return keepsakes.find((k) => textOf(k).includes(perk)) ?? null;
  return null;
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
 * Every companion the catalog or the account knows, owned first, each with
 * its account-wide progress, its keepsake and each character's own side.
 */
export function readCompanionGuide(input: CompanionGuideInput): CompanionGuide {
  const maxLevel = input.maxLevel ?? COMPANION_MAX_LEVEL;
  const accountById = new Map(input.account.map((a) => [a.collectibleId, a]));
  const factById = new Map(input.catalog.map((f) => [f.collectibleId, f]));
  const ids = [...new Set([...input.catalog.map((f) => f.collectibleId), ...input.account.map((a) => a.collectibleId)])];
  const used = new Set<number>();

  const companions = ids.map((id): CompanionProfile => {
    const fact = factById.get(id);
    const mine = accountById.get(id);
    const name = fact?.name ?? mine?.name ?? "Companion";
    const reading = readCompanion({ name, level: mine?.level, icon: mine?.icon, seenAt: mine?.seenAt }, maxLevel);
    const keepsake = keepsakeFor({ name, perk: fact?.perk }, input.keepsakes.filter((k) => !used.has(k.collectibleId)));
    if (keepsake) used.add(keepsake.collectibleId);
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
      perk: fact?.perk ? { name: said(fact.perk.name), description: said(fact.perk.description), icon: said(fact.perk.icon) } : null,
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
  companions.sort((a, b) => Number(b.owned) - Number(a.owned) || a.name.localeCompare(b.name));
  return {
    companions,
    looseKeepsakes: input.keepsakes.filter((k) => !used.has(k.collectibleId)),
    keepsakes: { total: input.keepsakes.length, unlocked: input.keepsakes.filter((k) => k.unlocked === true).length },
  };
}
