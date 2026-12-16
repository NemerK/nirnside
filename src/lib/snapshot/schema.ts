import { z } from "zod";
import { WRIT_CRAFTS } from "../game/writs";
import { ALLIANCES } from "../game/character";
import { coerceCompletedAchievementIds } from "../game/pithka";

/**
 * The Nirnside snapshot contract.
 *
 * This is the single source of truth for the shape of data the in-game addon
 * (NirnsideSnapshot) writes into SavedVariables, and that the importer reads.
 * The addon writes plain Lua tables mirroring these shapes; the Lua parser turns
 * them into these objects, and Zod validates them before they touch the DB.
 *
 * Everything here is "static, as-of-last-logout" data. Nothing here models
 * ticking buffs, food timers, or combat math (see .cursor/rules/nirnside.mdc).
 */

/**
 * Resilient array: parses each element independently and keeps only the ones
 * that validate, dropping (not rejecting-the-whole-import) anything malformed.
 * Real game data has occasional surprises; one odd ability must never throw away
 * an entire character — let alone the whole account. Non-array input degrades to
 * an empty list. This is applied at every level so failures stay contained to
 * the smallest possible piece.
 */
export function lenientArray<T extends z.ZodTypeAny>(element: T) {
  return z
    .array(z.unknown())
    .transform((arr) =>
      arr.flatMap((el) => {
        const r = element.safeParse(el);
        return r.success ? [r.data as z.infer<T>] : [];
      }),
    )
    .catch([] as z.infer<T>[]);
}

export const Region = z.enum(["EU", "NA"]);
export type Region = z.infer<typeof Region>;

export const Alliance = z.enum(ALLIANCES);

/** Where an item physically lives on the account. */
export const ItemLocation = z.enum([
  "worn",
  "backpack",
  "bank",
  "subscriberBank",
  "craftBag",
]);
export type ItemLocation = z.infer<typeof ItemLocation>;

export const ItemQuality = z.enum([
  "trash",
  "normal",
  "fine",
  "superior",
  "epic",
  "legendary",
  "mythic",
]);
export type ItemQuality = z.infer<typeof ItemQuality>;

/**
 * What an ability adds to the stat sheet, in the game's numbers
 * (GetAbilityDerivedStatAndEffectByIndex / GetAbilityAdvancedStatAndEffectByIndex).
 * `advanced` marks an Advanced Stats line; `format` says how the game shows it.
 * Snapshot 0.9.46+, Catalog 0.2.9+.
 */
export const StatEffect = z.object({
  /** The game's constant name, lower case ("critical_damage"): stable across patches. */
  key: z.string().nullable().optional(),
  stat: z.number().int(),
  label: z.string().nullable().optional(),
  value: z.number(),
  advanced: z.boolean().nullable().optional(),
  format: z.string().nullable().optional(),
});
export type StatEffect = z.infer<typeof StatEffect>;

/**
 * An item's numbers as its tooltip shows them (snapshot 0.9.46+). Only what
 * the item has is present: jewelry has no armor, a potion no weapon damage.
 */
const itemValueFields = {
  /** Armor rating (GetItemLinkArmorRating). */
  armor: z.number().int().nonnegative().nullable().optional(),
  /** Weapon or spell damage of a weapon (GetItemLinkWeaponPower). */
  weaponPower: z.number().int().nonnegative().nullable().optional(),
  /** The trait's text with its numbers (GetItemLinkTraitInfo). */
  traitText: z.string().nullable().optional(),
  /** Enchant charges on a weapon. */
  charges: z.number().int().nonnegative().nullable().optional(),
  maxCharges: z.number().int().nonnegative().nullable().optional(),
  /** Sell value in gold (GetItemLinkValue). */
  value: z.number().int().nonnegative().nullable().optional(),
  /** What using it does: a potion's, food's or poison's effects, with numbers. */
  use: z.array(z.string()).nullable().optional().catch(undefined),
};

export const Item = z.object({
  ...itemValueFields,
  /** The enchant's text with its numbers (GetItemLinkEnchantInfo). Snapshot 0.9.46+. */
  enchant: z.string().nullable().optional(),
  /** ESO itemId (numeric). Stable per item definition. */
  itemId: z.number().int().nonnegative(),
  /** Full itemLink string (|H...|h|h) as ESO produces it. Kept verbatim. */
  itemLink: z.string().optional(),
  name: z.string(),
  icon: z.string().optional(),
  quality: ItemQuality.optional(),
  /** Stack size in this location. */
  count: z.number().int().nonnegative().default(1),
  /** Which character owns this stack, or null for account-wide bags. */
  ownerCharacter: z.string().nullable().default(null),
  /** GetCurrentCharacterId of the owner, when known. Survives a reused name. */
  ownerCharacterId: z.string().nullable().default(null),
  location: ItemLocation,
  /** Set name if the item belongs to an item set, else null. */
  setName: z.string().nullable().default(null),
  setId: z.number().int().nonnegative().nullable().default(null),
  trait: z.string().nullable().default(null),
  /** Requested/effective level (e.g. CP160). */
  level: z.number().int().nonnegative().nullable().default(null),
  equipSlot: z.string().nullable().default(null),
  /** Item still exists in the live game catalog? False = keep showing in bags, hide from browse. */
  obtainable: z.boolean().default(true),
  bound: z.boolean().default(false),
  stolen: z.boolean().default(false),
  /** Scribing scripts inscribed on this item, if any. */
  scribing: z.array(z.string()).default([]),
  /**
   * Backpack filter tab, using the same buckets as the inventory window
   * (weapons, apparel, jewelry, …). Stable id, not the localized label.
   * Missing until the addon has classified this stack — never guessed.
   */
  bagCategory: z.string().nullable().optional(),
  /** Subfilter inside that tab (one-handed, light, food, …). */
  bagSubtype: z.string().nullable().optional(),
  /** The client's own tab label, when the game string was available. */
  bagCategoryLabel: z.string().nullable().optional(),
  bagSubtypeLabel: z.string().nullable().optional(),
  /** The game's item type (ITEMTYPE_*) and its label ("Food"). Addon 0.9.43+. */
  itemType: z.number().int().nonnegative().nullable().optional(),
  itemTypeLabel: z.string().nullable().optional(),
  /** The finer kind (SPECIALIZED_ITEMTYPE_*) and its label. Addon 0.9.43+. */
  specializedType: z.number().int().nonnegative().nullable().optional(),
  specializedTypeLabel: z.string().nullable().optional(),
  /**
   * The game's unique id for this very item (gear only), as a string: an
   * id64 does not fit a number. Addon 0.9.60+; absent on older saves.
   */
  uid: z.string().nullable().optional().catch(undefined),
});
export type Item = z.infer<typeof Item>;

/**
 * One morph slot on an active/ultimate ability. Ranks are independent: the
 * base can be IV while morph 1 is III and morph 2 is IV. `rank` is null when
 * this slot has never been purchased — never invent a rank.
 */
export const MorphSlot = z.object({
  /** 0 = base ability, 1 = first morph, 2 = second morph. */
  slot: z.number().int(),
  name: z.string(),
  abilityId: z.number().int().nonnegative().optional(),
  rank: z.number().int().nullable().optional().default(null),
  purchased: z.boolean().default(false),
  /** In-game .dds icon path (GetAbilityIcon). */
  icon: z.string().nullable().optional(),
  /** In-game tooltip text for this slot (GetAbilityDescription). */
  description: z.string().optional(),
  /** XP into the current rank, as the game reports it. Omitted if unavailable. */
  xp: z.number().int().nonnegative().optional(),
  xpMin: z.number().int().nonnegative().optional(),
  xpMax: z.number().int().nonnegative().optional(),
});
export type MorphSlot = z.infer<typeof MorphSlot>;

export const SkillMorph = z.object({
  name: z.string(),
  abilityId: z.number().int().nonnegative().optional(),
  rank: z.number().int().default(0),
  /** Currently selected slot: 0 = base, 1 = first morph, 2 = second morph. */
  morph: z.number().int().nullable().default(null),
  purchased: z.boolean().default(false),
  /** Applied skill style / skill styling collectible name, if any. */
  skillStyle: z.string().nullable().default(null),
  /** In-game .dds icon path for the currently shown morph/base. */
  icon: z.string().nullable().optional(),
  /** In-game tooltip text for the currently shown morph/base. */
  description: z.string().optional(),
  /** Passive abilities have upgrade ranks, not morphs. */
  passive: z.boolean().default(false),
  /** Passive upgrade cap (e.g. 2). Omitted when unknown or not a passive. */
  maxRank: z.number().int().nullable().optional(),
  /**
   * True when this is a scribing / crafted ability (grimoire). Those have no
   * morphs; purchase means the grimoire is unlocked.
   */
  crafted: z.boolean().default(false),
  /** True when scripts are currently scribed onto this grimoire. */
  scribed: z.boolean().default(false),
  /** Currently slotted focus / signature / affix script names. */
  scripts: z.array(z.string()).default([]),
  /**
   * Per-slot rank for base + both morphs. Empty on older snapshots that only
   * recorded the currently selected morph.
   */
  morphs: lenientArray(MorphSlot).default([]),
});
export type SkillMorph = z.infer<typeof SkillMorph>;

export const SkillLine = z.object({
  name: z.string(),
  category: z.string(),
  rank: z.number().int().default(0),
  /** True if this line comes from subclassing (borrowed from another class). */
  subclassed: z.boolean().default(false),
  /** Class lines only: whether the line is equipped right now (false when subclassing swapped it out). Newer addons. */
  active: z.boolean().nullable().optional(),
  /** Class lines only: whether it is one of the character's own class lines (IsPlayerClassSkillLine). Newer addons. */
  ownClass: z.boolean().nullable().optional(),
  /**
   * Vampire and Werewolf only: the game says the line was discovered and is
   * not available now, so the curse is off and this is its kept progress
   * (game/curses.ts). Snapshot 0.9.73+.
   */
  cured: z.boolean().nullable().optional(),
  /**
   * U50 Class Mastery skill line (five passives, two Class Mastery Points).
   * Distinct from subclassing "mastered" class lines.
   */
  classMastery: z.boolean().default(false),
  /** The line's class as the game names it: every class line from addon 0.9.44, Class Mastery before that. */
  className: z.string().nullable().optional(),
  /** The line's last rank, from the game (GetSkillLineRankXPExtents). Snapshot 0.9.50+. */
  lastRank: z.number().int().positive().nullable().optional().catch(undefined),
  /**
   * Snapshot 0.9.47 to 0.9.49 only: the highest rank that has a next one, so
   * one short of the last rank (49 on a 50-rank line). Never read it
   * directly: `reportedLastRank(lastRank, maxRank)` in game/skill-caps.ts.
   */
  maxRank: z.number().int().positive().nullable().optional().catch(undefined),
  /**
   * Experience inside the current rank, as the skills window's bar shows it:
   * `into` of `of` (GetSkillLineXPInfo). Absent at the last rank, where the
   * bar has nothing to fill. Snapshot 0.9.63+.
   */
  xp: z
    .object({ into: z.number().nonnegative(), of: z.number().positive() })
    .nullable()
    .optional()
    .catch(undefined),
  abilities: lenientArray(SkillMorph).default([]),
});
export type SkillLine = z.infer<typeof SkillLine>;

export const ChampionStar = z.object({
  name: z.string(),
  points: z.number().int().default(0),
  slotted: z.boolean().default(false),
  /** 1–4, the circle on that discipline's bar. Older snapshots omit it. */
  slot: z.number().int().min(1).max(4).optional().catch(undefined),
  /** Slottable, passive, or a constellation root. Older snapshots omit it. */
  kind: z.enum(["slottable", "passive", "cluster"]).optional().catch(undefined),
  icon: z.string().optional(),
  /** What these points give now, as the Champion window says it. Snapshot 0.9.46+. */
  bonus: z.string().nullable().optional(),
});

export const ChampionDiscipline = z.object({
  /** Warfare / Fitness / Craft. */
  name: z.string(),
  stars: lenientArray(ChampionStar).default([]),
  /** The game's own counts for this constellation. Snapshot 0.9.47+. */
  spent: z.number().int().nonnegative().nullable().optional().catch(undefined),
  unspent: z.number().int().nonnegative().nullable().optional().catch(undefined),
});

export const EquippedItem = z.object({
  ...itemValueFields,
  slot: z.string(),
  /** Which bar: "front", "back", or null for armor/jewelry. */
  bar: z.enum(["front", "back"]).nullable().default(null),
  itemId: z.number().int().nonnegative().optional(),
  name: z.string(),
  icon: z.string().optional(),
  quality: ItemQuality.optional(),
  setName: z.string().nullable().default(null),
  /** Game set id, once the snapshot kept it. Older files omit it. */
  setId: z.number().int().nonnegative().nullable().optional(),
  trait: z.string().nullable().default(null),
  enchant: z.string().nullable().default(null),
  scribing: z.array(z.string()).default([]),
  /** What the piece is, from the game's types ("Heavy Head", "Inferno Staff"). Newer addons only. */
  type: z.string().nullable().optional(),
  /** The game's count of this set's pieces worn on the active bar (GetItemLinkSetInfo). Newer addons only. */
  setCount: z.number().int().nonnegative().nullable().optional(),
  /** Of those, how many are perfected, as the game counts them. Newer addons only. */
  setPerfectedCount: z.number().int().nonnegative().nullable().optional(),
});

/**
 * What is this character's own about a companion (addon 0.9.51+): whether
 * they did the introductory quest, and, once a save has seen the companion
 * out on this character, rapport and the costume and mount it was given.
 */
export const Companion = z.object({
  collectibleId: z.number().int().nonnegative().nullable().optional(),
  name: z.string(),
  rapport: z.string().nullable().default(null),
  rapportValue: z.number().int().nullable().optional(),
  /** The game's sentence for this rapport level. */
  rapportDescription: z.string().nullable().optional(),
  introQuestDone: z.boolean().nullable().optional(),
  costume: z.string().nullable().optional(),
  mount: z.string().nullable().optional(),
  seenAt: z.number().int().nonnegative().nullable().optional(),
  /** Older saves only; the level is the account's. */
  level: z.number().int().nonnegative().default(0),
});
export type CharacterCompanion = z.infer<typeof Companion>;

/** One ability in a companion's skill line (addon 0.9.51+). */
export const CompanionAbility = z.object({
  abilityId: z.number().int().nonnegative(),
  name: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  unlocked: z.boolean().nullable().optional(),
  rankRequired: z.number().int().nonnegative().nullable().optional(),
});

export const CompanionSkillLine = z.object({
  lineId: z.number().int().nonnegative(),
  name: z.string(),
  /** The game's skill type word (Class, Weapon, Armor, Guild, Racial). */
  type: z.string().nullable().optional(),
  rank: z.number().int().nonnegative().nullable().optional(),
  active: z.boolean().nullable().optional(),
  discovered: z.boolean().nullable().optional(),
  abilities: lenientArray(CompanionAbility).default([]),
});

export const CompanionSlot = z.object({
  slot: z.number().int().positive(),
  ultimate: z.boolean().nullable().optional(),
  abilityId: z.number().int().nonnegative(),
  name: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
});

export const CompanionGear = z.object({
  slot: z.string(),
  itemId: z.number().int().nonnegative().nullable().optional(),
  name: z.string(),
  icon: z.string().nullable().optional(),
  quality: z.string().nullable().optional(),
  trait: z.string().nullable().optional(),
});

/** One zone's skyshards as the game lists them. Addon 0.9.56+. */
export const SkyshardZone = z.object({
  zoneId: z.number().int(),
  zone: z.string().nullable().optional(),
  shards: lenientArray(z.object({ id: z.number().int(), hint: z.string().nullable().optional() })).default([]),
});
export type SkyshardZone = z.infer<typeof SkyshardZone>;

/** A companion keepsake (Collections, Upgrades). Account-wide. Addon 0.9.51+. */
export const Keepsake = z.object({
  collectibleId: z.number().int().nonnegative(),
  name: z.string(),
  description: z.string().nullable().optional(),
  hint: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  unlocked: z.boolean().default(false),
  /** GetCollectibleReferenceId, as the game gives it. Addon 0.9.53+. */
  referenceId: z.number().int().nullable().optional().catch(null),
  achievementId: z.number().int().nonnegative().nullable().optional(),
  achievement: z.string().nullable().optional(),
});
export type Keepsake = z.infer<typeof Keepsake>;

/**
 * A companion on the account (addon 0.9.43+). Progress is account-wide.
 * Level and rapport are read only while that companion is out, so each row
 * keeps when it was last seen; rows never seen out have no level.
 */
export const AccountCompanion = z.object({
  collectibleId: z.number().int().nonnegative(),
  name: z.string(),
  icon: z.string().nullable().optional(),
  owned: z.boolean().default(false),
  level: z.number().int().nonnegative().nullable().optional(),
  rapport: z.string().nullable().optional(),
  rapportValue: z.number().int().nullable().optional(),
  seenAt: z.number().int().nonnegative().nullable().optional(),
  /** Addon 0.9.51+: the game's companion id, and what the one out carried. */
  companionId: z.number().int().nonnegative().nullable().optional(),
  /** The non-combat perk, known for every companion, out or not. Addon 0.9.53+. */
  perk: z
    .object({
      abilityId: z.number().int().nonnegative(),
      name: z.string().nullable().optional(),
      description: z.string().nullable().optional(),
      icon: z.string().nullable().optional(),
    })
    .nullable()
    .optional()
    .catch(null),
  xp: z.number().int().nonnegative().nullable().optional(),
  xpForLevel: z.number().int().nonnegative().nullable().optional(),
  skillLines: lenientArray(CompanionSkillLine).optional(),
  bar: lenientArray(CompanionSlot).optional(),
  gear: lenientArray(CompanionGear).optional(),
  outfit: z.string().nullable().optional(),
});
export type AccountCompanion = z.infer<typeof AccountCompanion>;

/** A lasting effect on the character at the save (addon 0.9.43+). Under a minute is left out. */
export const ActiveBuff = z.object({
  name: z.string(),
  abilityId: z.number().int().nonnegative().nullable().optional(),
  icon: z.string().nullable().optional(),
  stacks: z.number().int().nonnegative().nullable().optional(),
  /** Unix seconds when it runs out; missing = lasts until removed. */
  endsAt: z.number().int().nonnegative().nullable().optional(),
  /** A Mundus blessing ("Boon: The Warrior"). */
  mundus: z.boolean().nullable().optional(),
  /** The effect's text with this character's numbers. Blessings only before snapshot 0.9.46, every effect since. */
  description: z.string().nullable().optional(),
  /** What it adds to the stat sheet (a Mundus stone's amount). Snapshot 0.9.46+. */
  effects: lenientArray(StatEffect).optional(),
});
export type ActiveBuff = z.infer<typeof ActiveBuff>;

/**
 * The character sheet at the save (snapshot 0.9.46+): the Stats window's rows
 * and every Advanced Stat, with the game's names. Whatever was active at that
 * moment (food, Mundus, passives) is included, as in the game's window.
 */
export const StatLine = z.object({
  key: z.string(),
  stat: z.number().int(),
  label: z.string().nullable().optional(),
  value: z.number(),
});
export const AdvancedStatLine = z.object({
  category: z.string().nullable().optional(),
  /** The game's constant name, lower case ("critical_damage"). */
  key: z.string().nullable().optional(),
  stat: z.number().int(),
  label: z.string().nullable().optional(),
  format: z.string().nullable().optional(),
  flat: z.number().nullable().optional(),
  percent: z.number().nullable().optional(),
});
export const CharacterStats = z.object({
  main: lenientArray(StatLine).default([]),
  advanced: lenientArray(AdvancedStatLine).default([]),
});
export type CharacterStats = z.infer<typeof CharacterStats>;

/** A skill slotted on the front or back bar at the save (snapshot 0.9.46+). */
export const BarSkill = z.object({
  /** 1–5, then 6 for the ultimate. */
  slot: z.number().int().positive(),
  ultimate: z.boolean().nullable().optional(),
  abilityId: z.number().int().nonnegative().nullable().optional(),
  /** Set when a scribed skill sits here. */
  craftedAbilityId: z.number().int().nonnegative().nullable().optional(),
  name: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
  /** The tooltip text with this character's numbers. */
  description: z.string().nullable().optional(),
});
export type BarSkill = z.infer<typeof BarSkill>;
export const CharacterBar = z.object({
  bar: z.enum(["front", "back"]),
  skills: lenientArray(BarSkill).default([]),
});
export type CharacterBar = z.infer<typeof CharacterBar>;

/** Riding lessons (addon 0.9.43+). */
export const Riding = z.object({
  speed: z.number().int().nonnegative(),
  maxSpeed: z.number().int().nonnegative().nullable().optional(),
  stamina: z.number().int().nonnegative().nullable().optional(),
  maxStamina: z.number().int().nonnegative().nullable().optional(),
  capacity: z.number().int().nonnegative().nullable().optional(),
  maxCapacity: z.number().int().nonnegative().nullable().optional(),
  /** Unix seconds when the next lesson opens. */
  trainableAt: z.number().int().nonnegative().nullable().optional(),
});
export type Riding = z.infer<typeof Riding>;

export const BagSpace = z.object({ used: z.number().int().nonnegative(), size: z.number().int().nonnegative() });

/**
 * Daily board cell. `available` / `accepted` / `done` come from the game
 * (LFG reward eligibility or the journal). `cooldown` is the random-dungeon
 * reward timer. After the megaserver daily reset (EU 03:00 UTC / NA 10:00 UTC)
 * we never reuse yesterday's leftovers
 * — the hub shows `unknown` until the next logout scan.
 */
export const DailyStatus = z.enum(["available", "accepted", "ready", "done", "cooldown", "unknown"]);
export type DailyStatus = z.infer<typeof DailyStatus>;

export const DailyRandom = z.object({
  status: DailyStatus.default("unknown").catch("unknown"),
  remainingSeconds: z.number().int().nonnegative().optional(),
});
export type DailyRandom = z.infer<typeof DailyRandom>;

export const WritCraft = z.enum(WRIT_CRAFTS);

export const DailyWrit = z.object({
  craft: WritCraft,
  name: z.string().default(""),
  status: DailyStatus.default("unknown").catch("unknown"),
});
export type DailyWrit = z.infer<typeof DailyWrit>;

export const PledgeGiver = z.enum(["maj", "glirion", "urgarlag"]);

export const DailyPledge = z.object({
  giver: PledgeGiver,
  giverName: z.string().default(""),
  dungeon: z.string().nullable().optional(),
  status: DailyStatus.default("unknown").catch("unknown"),
  /** Veteran vs normal, from the journal hidden Veteran-enter objective (or the instance while still inside). */
  difficulty: z.enum(["normal", "veteran"]).optional(),
  /** True when the optional Death Challenge step completed. WPamA does not track this. */
  hardMode: z.boolean().optional(),
  /** True only when this gather found the pledge in the journal. */
  inJournal: z.boolean().optional(),
});
export type DailyPledge = z.infer<typeof DailyPledge>;

export const DailyWorldBoss = z.object({
  zone: z.string(),
  questId: z.number().int().nonnegative(),
  name: z.string().default(""),
  status: DailyStatus.default("unknown").catch("unknown"),
});
export type DailyWorldBoss = z.infer<typeof DailyWorldBoss>;

export const ZoneDailyKind = z.enum(["delve", "boss", "event"]);
export type ZoneDailyKind = z.infer<typeof ZoneDailyKind>;

/** One repeatable in a zone slot (delve, world boss, or world event). */
export const DailyZoneQuest = z.object({
  zone: z.string(),
  kind: ZoneDailyKind,
  questId: z.number().int().nonnegative(),
  name: z.string().default(""),
  status: DailyStatus.default("unknown").catch("unknown"),
});
export type DailyZoneQuest = z.infer<typeof DailyZoneQuest>;

export const CharacterDailies = z.object({
  /** ESO day this scan belongs to (EU rolls at 03:00 UTC, NA at 10:00 UTC). */
  dayKey: z.string(),
  /** Unix seconds of the next megaserver daily reset after this scan. */
  resetAt: z.number().int().nonnegative(),
  capturedAt: z.number().int().nonnegative(),
  randomNormal: DailyRandom.default({ status: "unknown" }),
  randomVeteran: DailyRandom.default({ status: "unknown" }),
  writs: lenientArray(DailyWrit).default([]),
  pledges: lenientArray(DailyPledge).default([]),
  /** DLC / chapter world-boss dailies (one pick per zone). Missing on older scans. */
  worldBosses: lenientArray(DailyWorldBoss).default([]),
  /**
   * Optional delve and world-event rows. The Snapshot addon does not write
   * these. World bosses stay in `worldBosses`.
   */
  zoneDailies: lenientArray(DailyZoneQuest).default([]),
  /** True only when a file already recorded delve and world-event quests. The addon leaves this false. */
  zoneDailiesKnown: z.boolean().default(false),
});
export type CharacterDailies = z.infer<typeof CharacterDailies>;

/** One trait cell on a smithing research line (9 traits × line). */
export const ResearchTrait = z.object({
  name: z.string(),
  known: z.boolean().default(false),
  researching: z.boolean().default(false),
  remainingSeconds: z.number().int().nonnegative().optional(),
});
export type ResearchTrait = z.infer<typeof ResearchTrait>;

export const ResearchLine = z.object({
  name: z.string(),
  traits: lenientArray(ResearchTrait).default([]),
});
export type ResearchLine = z.infer<typeof ResearchLine>;

export const ResearchCraft = z.object({
  craft: z.string(),
  name: z.string().default(""),
  maxSlots: z.number().int().nonnegative().default(0),
  lines: lenientArray(ResearchLine).default([]),
});
export type ResearchCraft = z.infer<typeof ResearchCraft>;

export const CharacterResearch = z.object({
  crafts: lenientArray(ResearchCraft).default([]),
});
export type CharacterResearch = z.infer<typeof CharacterResearch>;

/** One Lore Library crafting-motif book (a chapter, or the whole book). */
export const MotifChapter = z.object({
  name: z.string(),
  known: z.boolean().default(false),
  bookId: z.number().int().nonnegative().optional(),
});
export type MotifChapter = z.infer<typeof MotifChapter>;

/** One crafting motif collection (Lore Library → Crafting Motifs). Per character. */
export const MotifStyle = z.object({
  name: z.string(),
  known: z.number().int().nonnegative().default(0),
  total: z.number().int().nonnegative().default(0),
  chapters: lenientArray(MotifChapter).default([]),
});
export type MotifStyle = z.infer<typeof MotifStyle>;

export const RecipeEntry = z.object({
  name: z.string(),
  known: z.boolean().default(false),
  /** The Recipe Quality rank it requires (GetRecipeInfo's qualityReq), not the dish's quality. */
  quality: z.number().int().nonnegative().optional(),
  /** What it makes, by the game's item id: links it to the catalog's recipe. Snapshot 0.9.48+. */
  resultItemId: z.number().int().positive().nullable().optional().catch(undefined),
  /** Its ingredients, which the game names only to a character who knows it. Snapshot 0.9.49+. */
  ingredients: z
    .array(
      z.object({
        itemId: z.number().int().positive().nullable().optional().catch(undefined),
        name: z.string(),
        quantity: z.number().int().positive(),
        quality: z.number().int().nonnegative().nullable().optional(),
      }),
    )
    .nullable()
    .optional()
    .catch(undefined),
});
export type RecipeEntry = z.infer<typeof RecipeEntry>;

/** Provisioning recipe list or furnishing-plan list. Per character. */
export const RecipeList = z.object({
  name: z.string(),
  kind: z.enum(["provisioning", "furnishing"]).default("provisioning"),
  known: z.number().int().nonnegative().default(0),
  total: z.number().int().nonnegative().default(0),
  recipes: lenientArray(RecipeEntry).default([]),
});
export type RecipeList = z.infer<typeof RecipeList>;

/** One Collections → Outfit Styles collectible. Account-wide. */
export const OutfitStyle = z.object({
  collectibleId: z.number().int().nonnegative(),
  name: z.string(),
  icon: z.string().nullable().optional(),
  unlocked: z.boolean().default(false),
  /** Crafting itemStyleId when the game exposes it — links to motif knowledge. */
  itemStyleId: z.number().int().nonnegative().nullable().optional(),
  /** Armor weight the game draws it as: light, medium, heavy or special. Newer addons only. */
  weight: z.string().nullable().optional(),
  /** Outfit slot it fits: head … feet, or "weapon". Newer addons only. */
  slot: z.string().nullable().optional(),
  /** The item style's name, when the game names one (GetOutfitStyleItemStyleId). Addon 0.9.55+. */
  itemStyle: z.string().nullable().optional(),
  /**
   * The heading the game's outfit window files it under, in the game's
   * words: Light, Medium, Heavy, Undaunted, Clothing, Signature for armor;
   * Axe, Hammer, Sword, Dagger, Bow, Staff, Shield, Rune for weapons.
   * Absent for a style of no type. Addon 0.9.55+.
   */
  gearType: z.string().nullable().optional(),
  /** The type's number, which is the game's order for the headings. Addon 0.9.55+. */
  gearTypeOrder: z.number().int().nullable().optional().catch(undefined),
  /** GetCollectibleSortOrder. Addon 0.9.55+. */
  sortOrder: z.number().int().nullable().optional().catch(undefined),
});
export type OutfitStyle = z.infer<typeof OutfitStyle>;

export const OutfitStyleGroup = z.object({
  name: z.string(),
  styles: lenientArray(OutfitStyle).default([]),
});
export type OutfitStyleGroup = z.infer<typeof OutfitStyleGroup>;

/** One top-level Outfit Styles category (Hats, Light Armor, …) as the game lists it. */
export const OutfitStyleCategory = z.object({
  name: z.string(),
  /** "Armor Styles" or "Weapon Styles", the heading the category sits under. Addon 0.9.55+. */
  parent: z.string().nullable().optional(),
  groups: lenientArray(OutfitStyleGroup).default([]),
});
export type OutfitStyleCategory = z.infer<typeof OutfitStyleCategory>;

function coerceResearch(value: unknown): { crafts: unknown[] } {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const crafts = (value as { crafts?: unknown }).crafts;
    if (Array.isArray(crafts)) return { crafts };
  }
  return { crafts: [] };
}

/** One unlocked house collectible. Account-wide — not a house bank. */
export const House = z.object({
  collectibleId: z.number().int().nonnegative(),
  houseId: z.number().int().nonnegative().optional(),
  name: z.string(),
  location: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
  primary: z.boolean().default(false),
});
export type House = z.infer<typeof House>;

/**
 * Wizard's Wardrobe setups, read from that addon's own SavedVariables
 * (`WizardsWardrobeSV`) on disk — the same sanctioned local-only data path we
 * already use. The in-game reader resolves item/skill names and icons, so the
 * app renders exactly what the game gave, never computed. Absent when the
 * player does not use Wizard's Wardrobe.
 */
export const WardrobeGearPiece = z.object({
  slot: z.string().default(""),
  name: z.string().default(""),
  icon: z.string().nullable().optional(),
  setName: z.string().nullable().default(null),
  /** Game set id, once the snapshot kept it. Older files omit it. */
  setId: z.number().int().nonnegative().nullable().optional(),
  trait: z.string().nullable().default(null),
  quality: ItemQuality.nullable().optional(),
  mythic: z.boolean().default(false),
  /**
   * Where the piece was when the character saved, found by the unique id
   * Wizard's Wardrobe keeps for it: worn, in the character's bag, in the
   * bank, or none of those (on another character, or gone). Addon 0.9.59+;
   * absent on older saves.
   */
  where: z.enum(["worn", "bag", "bank", "elsewhere"]).optional().catch(undefined),
  /** The item's unique id, as Wizard's Wardrobe keeps it. Addon 0.9.59+. */
  uid: z.string().optional().catch(undefined),
});

export const WardrobeSkill = z.object({
  name: z.string().default(""),
  icon: z.string().nullable().optional(),
  /** GetAbilityDescription, once the snapshot kept it. Older files omit it. */
  description: z.string().optional(),
});

export const WardrobeBar = z.object({
  bar: z.enum(["front", "back"]),
  skills: lenientArray(WardrobeSkill).default([]),
});

export const WardrobeSetup = z.object({
  name: z.string().default(""),
  gear: lenientArray(WardrobeGearPiece).default([]),
  bars: lenientArray(WardrobeBar).default([]),
  /** Champion star names, as slotted in the setup. Empty when none saved. */
  cp: z.array(z.string()).default([]),
  food: WardrobeGearPiece.nullable().default(null),
});

export const WardrobePage = z.object({
  /** Wizard's Wardrobe page id, 1-based. Older snapshots omit it. */
  id: z.number().int().positive().optional(),
  /** The page name from the addon dropdown, unchanged. */
  name: z.string().default(""),
  setups: lenientArray(WardrobeSetup).default([]),
});

export const WardrobeZone = z.object({
  /** Wizard's Wardrobe zone tag (GEN, CR, AA, …). */
  tag: z.string().default(""),
  /** Readable zone name (Cloudrest, General, …). */
  name: z.string().default(""),
  pages: lenientArray(WardrobePage).default([]),
});

export const Wardrobe = z.object({
  /** True when the setups are the account-wide Wizard's Wardrobe storage. */
  accountWide: z.boolean().default(false),
  zones: lenientArray(WardrobeZone).default([]),
});
export type Wardrobe = z.infer<typeof Wardrobe>;
export type WardrobeSetup = z.infer<typeof WardrobeSetup>;
export type WardrobeZone = z.infer<typeof WardrobeZone>;
export type WardrobePage = z.infer<typeof WardrobePage>;

export const Character = z.object({
  id: z.string(),
  name: z.string(),
  class: z.string(),
  race: z.string(),
  alliance: Alliance,
  gender: z.string().nullable().default(null),
  level: z.number().int().default(1),
  championPoints: z.number().int().default(0),
  mundus: z.string().nullable().default(null),
  /** Every active blessing, two with Twice-Born Star. Addon 0.9.43+. */
  mundusBoons: z.array(z.string()).optional().catch(undefined),
  buffs: lenientArray(ActiveBuff).optional(),
  riding: Riding.nullable().optional().catch(null),
  /** Unspent skill points. */
  skillPoints: z.number().int().nonnegative().nullable().optional().catch(null),
  /**
   * Skill points spent, as the game's skills window counts them
   * (ZO_SkillLineData:GetNumPointsAllocated over every line but Class
   * Mastery). Spent plus unspent is everything earned. Addon 0.9.57+.
   */
  skillPointsSpent: z.number().int().nonnegative().nullable().optional().catch(null),
  /** Skyshard pieces toward the next point. */
  skyshards: z.number().int().nonnegative().nullable().optional().catch(null),
  /** Ids of the skyshards this character has absorbed (GetSkyshardDiscoveryStatus). Absent when not read. Addon 0.9.56+. */
  skyshardsAcquired: z.array(z.number().int()).nullable().optional().catch(null),
  /** Ids of the skyshards this character has seen but not absorbed. Addon 0.9.56+. */
  skyshardsSeen: z.array(z.number().int()).nullable().optional().catch(null),
  /** Ids of every quest this character has completed (GetNextCompletedQuestId). Addon 0.9.56+. */
  completedQuests: z.array(z.number().int()).nullable().optional().catch(null),
  /** Alliance War rank, 0 to 50 (GetUnitAvARank). Addon 0.9.56+. */
  avaRank: z.number().int().nonnegative().nullable().optional().catch(null),
  backpack: BagSpace.nullable().optional().catch(null),
  stats: CharacterStats.nullable().optional().catch(null),
  bars: lenientArray(CharacterBar).optional(),
  /** Attribute point spend. */
  attributes: z
    .object({ magicka: z.number().int(), health: z.number().int(), stamina: z.number().int() })
    .partial()
    .default({}),
  vampire: z
    .object({ isVampire: z.boolean().default(false), stage: z.number().int().default(0) })
    .default({ isVampire: false, stage: 0 }),
  werewolf: z.object({ isWerewolf: z.boolean().default(false) }).default({ isWerewolf: false }),
  /**
   * True when this character's U50 Class Mastery skill line is unlocked
   * (all three native class lines at 50, not subclassing).
   */
  classMastery: z.boolean().default(false),
  /**
   * Class skill lines the account has mastered (leveled to 50), which unlocks
   * them for subclassing on any character. Names only — captured from the game.
   */
  classMasteries: z.array(z.string()).default([]),
  skillLines: lenientArray(SkillLine).default([]),
  champion: lenientArray(ChampionDiscipline).default([]),
  equipped: lenientArray(EquippedItem).default([]),
  companions: lenientArray(Companion).default([]),
  /** Known scribing scripts (names) for this character. */
  scribingScripts: z.array(z.string()).default([]),
  /** Full smithing research grid (324 traits). Old `{craft,trait,remaining}[]` stubs are dropped. */
  research: z.preprocess(coerceResearch, CharacterResearch).catch({ crafts: [] }),
  /**
   * Lore Library → Crafting Motifs, this character. Not outfit styles.
   * Snapshot 0.9.67+ saves the styles once for the account and, here, only
   * the styles listed and the chapters read; shared-books.ts builds this
   * list from them before the save reaches the schema.
   */
  motifs: lenientArray(MotifStyle).default([]),
  /**
   * Provisioning recipes + furnishing plans this character knows or is
   * missing. Snapshot 0.9.67+ saves the recipe book once for the account
   * and, here, only the recipes known (shared-books.ts, as for motifs).
   */
  recipeLists: lenientArray(RecipeList).default([]),
  /**
   * The character's level in each craft's level passive (Metalworking,
   * Engraver, …) and `recipeQuality`, as the crafting station checks them.
   * Snapshot 0.9.48+.
   */
  craftLevels: z.record(z.string(), z.number().int().nonnegative()).nullable().optional().catch(null),
  /** Wizard's Wardrobe setups for this character, if that addon is installed. */
  wardrobe: Wardrobe.nullable().default(null),
  /** Unix seconds of this character's last logout snapshot. null = never logged since install. */
  lastSeen: z.number().int().nonnegative().nullable().default(null),
  /** Character wallet gold as of last snapshot. Not account-wide. */
  gold: z.number().int().nonnegative().default(0),
  /** Tel Var stones on this character as of last snapshot. Not account-wide. */
  telVar: z.number().int().nonnegative().default(0),
  /** Alliance Points on this character. AP is character-bound in live ESO. */
  alliancePoints: z.number().int().nonnegative().default(0),
  /**
   * Everything this character carries, by currency key: gold, Tel Var,
   * Alliance Points, Writ Vouchers and whatever else the game keeps on the
   * character (GetCurrencyPlayerStoredLocation). Addon 0.9.53+.
   */
  wallet: z.record(z.string(), z.number()).nullable().optional().catch(null),
  /**
   * Random dungeon / writ / pledge state as of last logout. Null on older
   * snapshots and on roster stubs that have never logged in with the addon.
   * A malformed block degrades to null — it must never drop the character.
   */
  dailies: CharacterDailies.nullable().optional().default(null).catch(null),
  /**
   * Set when this character is gone from the live ESO roster (deleted).
   * The last snapshot is kept in Archive; it must not appear as a current toon.
   */
  archivedAt: z.number().int().nonnegative().nullable().default(null),
});
export type Character = z.infer<typeof Character>;

export const StickerbookPiece = z.object({
  /** Gear slot label (Head, Chest, …) or a fallback like "Slot 1". */
  slot: z.string().default(""),
  /**
   * Human-readable item type incl. weight/weapon, e.g. "Heavy Head",
   * "Restoration Staff", "Necklace". This is what the UI shows.
   */
  type: z.string().default(""),
  /** Armor weight ("Light" | "Medium" | "Heavy") when applicable, else null. */
  weight: z.string().nullable().default(null),
  /** The actual item name for this piece, e.g. "Ancient Dragonguard Helm". */
  name: z.string().default(""),
  /** Same itemId as the bag copy, once a snapshot recorded the collection link. */
  itemId: z.number().int().nonnegative().optional(),
  /** In-game .dds icon path for the piece's item, resolved by GameIcon. */
  icon: z.string().nullable().default(null),
  collected: z.boolean().default(false),
});
export type StickerbookPiece = z.infer<typeof StickerbookPiece>;

/**
 * Pieces are an ordered array (game slot order). Older snapshots wrote a
 * `{ slotLabel: boolean }` map; we transparently upgrade that legacy shape so
 * old data never breaks the UI.
 */
const StickerbookPieces = z.preprocess((v) => {
  if (Array.isArray(v)) return v;
  if (v && typeof v === "object") {
    return Object.entries(v as Record<string, unknown>).map(([slot, collected]) => ({
      slot,
      type: slot,
      weight: null,
      name: slot,
      icon: null,
      collected: Boolean(collected),
    }));
  }
  return [];
}, z.array(StickerbookPiece));

/** One lead in a mythic antiquity set. Names come from the client API. */
export const MythicLead = z.object({
  antiquityId: z.number().int().nonnegative(),
  name: z.string(),
  icon: z.string().nullable().optional(),
  recovered: z.boolean().default(false),
  hasLead: z.boolean().default(false),
  /**
   * Scrying zone, and only once the client would show it (the lead is in hand).
   * The drop-site sentence is not in this API.
   */
  zone: z.string().nullable().optional(),
});
export type MythicLead = z.infer<typeof MythicLead>;

export const MythicSet = z.object({
  setId: z.number().int().nonnegative(),
  name: z.string(),
  icon: z.string().nullable().optional(),
  collected: z.boolean().default(false),
  leads: lenientArray(MythicLead).default([]),
});
export type MythicSet = z.infer<typeof MythicSet>;

/**
 * The game's own numbers for its caps, timers and costs, read where the
 * game's UI reads them (snapshot 0.9.47+). Every field is optional: one the
 * client didn't give is simply left out, and the model falls back to its
 * reference value for that one (game/rules.ts).
 */
const optNum = z.number().nullable().optional().catch(undefined);
export const SavedRules = z.object({
  maxLevel: optNum,
  championCap: optNum,
  championPerConstellation: optNum,
  championSlots: z
    .array(z.object({ disciplineId: z.number().int(), name: z.string().nullable().optional(), slots: z.number().int().nonnegative() }))
    .optional()
    .catch(undefined),
  maxAbilityRank: optNum,
  skyshardsPerPoint: optNum,
  /** Skill points awarded on reaching each level, level 1 first (GetSkillPointsAwardedForLevel). Addon 0.9.56+. */
  skillPointsByLevel: z.array(z.number().int().nonnegative()).optional().catch(undefined),
  companionMaxLevel: optNum,
  companionSlotsByLevel: z.array(z.number().int().nonnegative()).optional().catch(undefined),
  rapportMin: optNum,
  rapportMax: optNum,
  retraitCost: optNum,
  dailyResetAt: optNum,
  weeklyResetAt: optNum,
  currencyCaps: z.record(z.string(), z.number().nonnegative()).optional().catch(undefined),
});
export type SavedRules = z.infer<typeof SavedRules>;

export const StickerbookSet = z.object({
  setId: z.number().int().nonnegative(),
  name: z.string(),
  /** Top-level category, mirroring the game tree: Overland, Dungeons, Trials… */
  category: z.string().default("Unknown"),
  /** Specific subcategory within the parent (zone/dungeon/trial name). */
  subcategory: z.string().nullable().default(null),
  /** Game's own ordering, so the UI tree matches the in-game order. */
  categoryOrder: z.number().default(0),
  subOrder: z.number().default(0),
  pieces: StickerbookPieces.default([]),
  /**
   * Bonus lines read from a collection piece link. Missing on snapshots taken
   * before the addon recorded them — never invented here.
   */
  bonuses: z
    .array(
      z.object({
        pieces: z.number().int().nonnegative(),
        text: z.string(),
        /** The perfected line: only perfected pieces count toward it. Addon 0.9.43+. */
        perfected: z.boolean().nullable().optional(),
      }),
    )
    .optional(),
  /** Max pieces equipped, from GetItemLinkSetInfo. Missing until a snapshot records it. */
  maxEquip: z.number().int().positive().optional(),
  /** Crystals the transmute station charges to reconstruct a piece (GetItemReconstructionCurrencyOptionCost). Snapshot 0.9.47+. */
  reconstructCost: z.number().int().nonnegative().nullable().optional().catch(undefined),
});
export type StickerbookSet = z.infer<typeof StickerbookSet>;

export const Guild = z.object({
  name: z.string(),
  rank: z.string().nullable().default(null),
  trader: z.boolean().default(false),
});

/**
 * One achievement, exactly as the game reports it. This is the Pithka-style
 * board's single source of truth: name, description, points and completion all
 * come straight from ESO, so nothing is guessed. `category` is the top-level
 * ESO achievement category ("Dungeons" / "Trials" / "Group Arenas" / ...) and
 * `content` is the subcategory (the specific dungeon/trial/arena) that the
 * board groups by. `title` is the title reward, if this achievement grants one.
 */
export const AchievementRecord = z.object({
  id: z.number().int().nonnegative().default(0),
  name: z.string(),
  description: z.string().default(""),
  points: z.number().int().nonnegative().default(0),
  completed: z.boolean().default(false),
  category: z.string().default(""),
  content: z.string().default(""),
  title: z.string().nullable().default(null),
  /** Date earned as the game reports it (e.g. "2024-11-05"), or null. */
  date: z.string().nullable().default(null),
  /**
   * Whose the achievement is, as the game says (`GetAchievementPersistenceLevel`):
   * the account's, or each character's own. Snapshot 0.9.65+; absent in an
   * older save, where it is not known and must not be guessed.
   */
  persistence: z.enum(["account", "character"]).optional().catch(undefined),
});
export type AchievementRecord = z.infer<typeof AchievementRecord>;

/**
 * Account-level scalars use `.catch(...)` (not just `.default(...)`) so a single
 * present-but-invalid value can never reject the whole snapshot. `.default`
 * covers a *missing* value; `.catch` covers a value the game/addon wrote in an
 * unexpected shape (e.g. a currency the API returns negative, or a stray float).
 * This mirrors `lenientArray` above: one odd field degrades to a safe default
 * instead of blanking the entire account. Missing/unreadable data reads as its
 * empty default — never faked, and the character/item lists still load.
 */
export const AccountSnapshot = z.object({
  // A snapshot with no account name is unusable; load.ts backfills it from the
  // SavedVariables account key, so an empty string here is still recoverable.
  displayName: z.string().catch(""),
  region: Region.default("EU").catch("EU"),
  /** ESO API version at time of snapshot (used to detect patch changes). */
  apiVersion: z.number().int().nonnegative().default(0).catch(0),
  esoPlus: z.boolean().default(false).catch(false),
  /** Unix seconds of the most recent snapshot write. */
  lastSnapshot: z.number().int().nonnegative().default(0).catch(0),
  gold: z.number().int().nonnegative().default(0).catch(0),
  // Per-currency values are coerced tolerantly so one odd amount does not drop
  // every currency; the whole record still falls back to {} as a last resort.
  currencies: z
    .record(z.string(), z.number().int().catch(0))
    .default({})
    .catch({}),
  guilds: lenientArray(Guild).default([]),
  items: lenientArray(Item).default([]),
  /** Companions on the account. Addon 0.9.43+. */
  companions: lenientArray(AccountCompanion).default([]),
  /**
   * The game's skyshards: each zone that has any, and each skyshard's hint,
   * as the world map reads them. Addon 0.9.56+.
   */
  skyshards: lenientArray(SkyshardZone).optional(),
  /** Companion keepsakes, unlocked or not. Addon 0.9.51+. */
  keepsakes: lenientArray(Keepsake).default([]),
  /** What the bank holds, by currency key (CanCurrencyBeStoredInLocation). Addon 0.9.53+. */
  bankCurrencies: z.record(z.string(), z.number()).nullable().optional().catch(null),
  /** Which collectibles are unlocked, by id (outfit styles are saved apart). Addon 0.9.52+. */
  collectibles: z
    .object({
      unlocked: lenientArray(z.number().int().nonnegative()).default([]),
      total: z.number().int().nonnegative().nullable().optional(),
    })
    .nullable()
    .optional()
    .catch(null),
  /** Bank and ESO Plus bank together. Addon 0.9.43+. */
  bankSpace: BagSpace.nullable().optional().catch(null),
  /** The game's own numbers for its caps, timers and costs. Snapshot 0.9.47+. */
  rules: SavedRules.nullable().optional().catch(null),
  characters: lenientArray(Character).default([]),
  /**
   * Characters that were on the account and have since been deleted.
   * Last-known snapshot only; they are not the live roster.
   */
  archivedCharacters: lenientArray(Character).default([]),
  stickerbook: lenientArray(StickerbookSet).default([]),
  /**
   * Legacy: account-wide earned achievement NAMES only. Kept for back-compat
   * with older snapshots. New snapshots also fill `achievementRecords` below,
   * which the board prefers because it carries the full game truth.
   */
  achievements: z.array(z.string()).default([]).catch([]),
  /**
   * Structured trial/dungeon/arena achievements straight from the game — the
   * authoritative source for the Pithka-style board. ESO achievements are
   * account-wide; the API does not expose which character earned them, so we do
   * not fabricate per-character attribution.
   */
  achievementRecords: lenientArray(AchievementRecord).default([]),
  /**
   * Every achievement id the account has completed (a flat set). This is what
   * the Pithka-style board runs on: for each achievement Pithka tracks (by id),
   * we simply check membership here — exactly what the in-game add-on does with
   * IsAchievementComplete. Sparse and cheap; written on logout/ReloadUI only.
   */
    completedAchievementIds: z
      .preprocess((v) => coerceCompletedAchievementIds(v), z.array(z.number().int().nonnegative()))
      .catch([]),
  /**
   * Per-character completed ids. Maelstrom Arena clears are still character-bound
   * in live ESO; we keep each toon's list and union them so the board stays
   * checked if any character has earned it.
   */
  characterCompletedIds: z
    .preprocess((v) => {
      if (v == null || typeof v !== "object" || Array.isArray(v)) return {};
      const out: Record<string, number[]> = {};
      for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
        const ids = coerceCompletedAchievementIds(val);
        if (ids.length > 0) out[k] = ids;
      }
      return out;
    }, z.record(z.string(), z.array(z.number().int().nonnegative())))
    .catch({}),
  /**
   * Houses this account has unlocked (collectibles). Never a house bank —
   * only ownership, location, and which one is the primary residence.
   */
  houses: lenientArray(House).default([]),
  /**
   * Mythic antiquity sets from the client. Each set is the mythic plus its
   * leads. `collected` is the set recovered in the antiquity codex. Lead drop
   * writeups are not stored — the client does not publish them.
   */
  mythics: lenientArray(MythicSet).default([]),
  /**
   * Collections → Outfit Styles, as the game trees it. Account-wide cosmetics.
   * Not motif craft knowledge, not stickerbook set pieces, not an outfit editor.
   */
  outfitStyles: lenientArray(OutfitStyleCategory).default([]),
});
export type AccountSnapshot = z.infer<typeof AccountSnapshot>;
