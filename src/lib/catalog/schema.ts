import { reportedLastRank } from "../game/skill-caps";
import { z } from "zod";
import { StatEffect } from "../snapshot/schema";

/**
 * The Tamriel catalog contract — the "everything about ESO" half of the app.
 *
 * Accuracy rule (see .cursor/rules/nirnside.mdc): in-game data is truth. Every
 * entry carries a `source`, and the app badges anything that isn't in-game
 * verified. Numeric combat values are the most volatile per patch, so reference
 * seed data marks itself accordingly and the in-game catalog scan overrides it.
 */

/**
 * Where a catalog entry came from:
 * - `ingame`: this player's own game, read by their own catalog scan or save;
 * - `published`: the scan Nirnside itself publishes with each release
 *   (owner, December 2026), read from the game by the same addon on another
 *   machine. Tooltip numbers in it are as the game showed them to the
 *   character that scanned;
 * - `community`, `reference`: not read from the game.
 */
export const CatalogSource = z.enum(["ingame", "published", "community", "reference"]);
export type CatalogSource = z.infer<typeof CatalogSource>;

/** True when the game itself was read: the player's own scan or save, or Nirnside's published scan. */
export function fromGame(source: string | null | undefined): boolean {
  return source === "ingame" || source === "published";
}

/** The API version in a scan's patch label ("API101051" is 101051); null for any other label. */
export function apiOf(patch: string | null | undefined): number | null {
  const m = /^API(\d+)$/.exec(patch ?? "");
  return m ? Number(m[1]) : null;
}

export const CatalogDomain = z.enum(["set", "skillline", "skill", "cp", "grimoire", "script", "achievement", "mundus", "food", "recipe", "house", "companion", "collectible"]);
export type CatalogDomain = z.infer<typeof CatalogDomain>;

const base = {
  id: z.string(),
  name: z.string(),
  source: CatalogSource.default("reference"),
  /** Empty when the entry doesn't say: the import files it under its bundle's patch. */
  patch: z.string().default(""),
};

export const SetBonus = z.object({
  pieces: z.number().int().min(1).max(12),
  text: z.string(),
  /** The perfected line (GetItemLinkSetBonusInfo's third return): only perfected pieces count toward it. */
  perfected: z.boolean().nullable().optional(),
});

export const CatalogSet = z.object({
  ...base,
  setId: z.number().int().nonnegative().nullable().default(null),
  category: z.string(), // Trial, Dungeon, Monster Set, Mythic, PvP, Crafted, Arena, Overland, Class
  dlc: z.string().nullable().default(null),
  dropSource: z.string().nullable().default(null),
  maxEquip: z.number().int().min(1).max(12).default(5),
  traitsNeeded: z.number().int().nonnegative().nullable().default(null), // crafted sets
  bonuses: z.array(SetBonus).default([]),
  icon: z.string().nullable().default(null),
});
export type CatalogSet = z.infer<typeof CatalogSet>;

export const CatalogMorph = z.object({
  name: z.string(),
  abilityId: z.number().int().nonnegative().nullable().default(null),
  description: z.string().default(""),
  icon: z.string().nullable().default(null),
  /** true = a morph of a base ability; false = the base skill. */
  isMorph: z.boolean().default(false),
});

export const CatalogSkill = z.object({
  ...base,
  lineId: z.string(),
  type: z.enum(["active", "passive", "ultimate"]).default("active"),
  description: z.string().default(""),
  morphs: z.array(CatalogMorph).default([]),
  icon: z.string().nullable().default(null),
});
export type CatalogSkill = z.infer<typeof CatalogSkill>;

export const CatalogSkillLine = z.object({
  ...base,
  category: z.string(), // Class, Weapon, Armor, World, Guild, Alliance War, Racial, Craft
  className: z.string().nullable().default(null),
  /** Live rank cap for this line (50 for most; guild/PvP/curse lines cap lower). */
  maxRank: z.number().int().positive().nullable().default(null),
  /** The line's last rank as the game reported it (Catalog 0.2.13+); reference rows never have it. */
  lastRank: z.number().int().positive().nullable().optional().catch(undefined),
  /**
   * Catalog 0.2.10 to 0.2.12 only: one short of the last rank (49 on a
   * 50-rank line), and those scans wrote the same short number to `maxRank`.
   * Imports and the catalog's heal step turn it into `lastRank`.
   */
  gameMaxRank: z.number().int().positive().nullable().optional().catch(undefined),
  icon: z.string().nullable().default(null),
});
export type CatalogSkillLine = z.infer<typeof CatalogSkillLine>;

/**
 * A skill line as current scans write it: an older scan's short
 * `gameMaxRank` becomes `lastRank` (one more), `maxRank` follows it, and the
 * old field is dropped so the fix is applied once.
 */
export function withLastRank<T extends { lastRank?: number | null; gameMaxRank?: number | null; maxRank?: number | null }>(line: T): T {
  if (line.lastRank != null || line.gameMaxRank == null) return line;
  const lastRank = reportedLastRank(null, line.gameMaxRank);
  const { gameMaxRank: _short, ...rest } = line;
  void _short;
  return { ...rest, lastRank, maxRank: lastRank } as T;
}

export const CatalogCPStar = z.object({
  ...base,
  category: z.string(), // Warfare, Fitness, Craft
  type: z.enum(["slottable", "passive", "cluster"]).default("slottable"),
  description: z.string().default(""),
  maxPoints: z.number().int().positive().default(50),
  icon: z.string().nullable().default(null),
});
export type CatalogCPStar = z.infer<typeof CatalogCPStar>;

/** Scribing: a grimoire defines which script slots it accepts. */
export const CatalogGrimoire = z.object({
  ...base,
  skillLine: z.string(),
  description: z.string().default(""),
  /** Which focus/signature/affix script ids are valid for this grimoire. */
  focusScripts: z.array(z.string()).default([]),
  signatureScripts: z.array(z.string()).default([]),
  affixScripts: z.array(z.string()).default([]),
  icon: z.string().nullable().default(null),
});
export type CatalogGrimoire = z.infer<typeof CatalogGrimoire>;

export const CatalogScript = z.object({
  ...base,
  slot: z.enum(["focus", "signature", "affix"]),
  effect: z.string().default(""),
  /** GetCraftedAbilityScriptIcon, when a catalog scan has seen it. */
  icon: z.string().nullable().default(null),
});
export type CatalogScript = z.infer<typeof CatalogScript>;

/** Pithka-style trial/dungeon/arena achievement (account-wide in ESO). */
export const CatalogAchievement = z.object({
  ...base,
  category: z.string(), // Trial, Dungeon, Arena
  content: z.string(), // the specific trial/dungeon/arena name
  subtype: z.enum(["Completion", "Hard Mode", "Speed", "No Death", "Trifecta"]).default("Completion"),
  description: z.string().default(""),
});
export type CatalogAchievement = z.infer<typeof CatalogAchievement>;

/** A Mundus blessing as the game describes it this patch. Catalog 0.2.5+, or learned from a character's buff. */
export const CatalogMundus = z.object({
  ...base,
  abilityId: z.number().int().nonnegative().nullable().default(null),
  description: z.string().default(""),
  icon: z.string().nullable().default(null),
  /** The stone's amounts in the game's numbers. Catalog 0.2.9+. */
  effects: z.array(StatEffect).default([]).catch([]),
});
export type CatalogMundus = z.infer<typeof CatalogMundus>;

/**
 * What a collectible says about itself in the Collections window: its
 * description, its hint (the game's own line on where it comes from), its
 * category and the achievement it is tied to. Catalog 0.2.14+.
 */
const collectibleFacts = {
  collectibleId: z.number().int().nonnegative(),
  description: z.string().nullable().default(null),
  /** GetCollectibleHint: how the game says you get it. */
  hint: z.string().nullable().default(null),
  icon: z.string().nullable().default(null),
  /** The Collections category the game files it under. */
  category: z.string().nullable().default(null),
  /** IsCollectiblePurchasable: on sale in the Crown Store at the scan. */
  purchasable: z.boolean().nullable().optional(),
  achievementId: z.number().int().nonnegative().nullable().optional(),
  achievement: z.string().nullable().optional(),
};

/** How many furnishings a house takes, per the game's four limits. */
export const HouseLimits = z.object({
  traditional: z.number().int().nonnegative().optional(),
  special: z.number().int().nonnegative().optional(),
  collectible: z.number().int().nonnegative().optional(),
  specialCollectible: z.number().int().nonnegative().optional(),
});
export type HouseLimits = z.infer<typeof HouseLimits>;

/** A house, owned or not, as the game lists it. Catalog 0.2.14+. */
export const CatalogHouse = z.object({
  ...base,
  ...collectibleFacts,
  houseId: z.number().int().nonnegative().nullable().default(null),
  /** GetHouseFoundInZoneId, by name. */
  zone: z.string().nullable().default(null),
  zoneId: z.number().int().nonnegative().nullable().optional(),
  /** The game's own word for its class of house (SI_HOUSECATEGORYTYPE). */
  houseType: z.string().nullable().default(null),
  image: z.string().nullable().optional(),
  limits: HouseLimits.nullable().optional().catch(null),
});
export type CatalogHouse = z.infer<typeof CatalogHouse>;

/** A companion as the game describes them. Catalog 0.2.14+. */
export const CatalogCompanion = z.object({
  ...base,
  ...collectibleFacts,
  companionId: z.number().int().nonnegative().nullable().default(null),
  race: z.string().nullable().default(null),
  gender: z.string().nullable().default(null),
  /** The non-combat perk (GetCompanionPassivePerkAbilityId), in the game's words. */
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
  /** The quest that recruits them (GetCompanionIntroQuestId) and its zone. */
  introQuest: z
    .object({
      questId: z.number().int().nonnegative(),
      name: z.string().nullable().optional(),
      zone: z.string().nullable().optional(),
    })
    .nullable()
    .optional()
    .catch(null),
});
export type CatalogCompanion = z.infer<typeof CatalogCompanion>;

/**
 * One collectible in the game's Collections tree (a mount, a pet, a
 * costume, a memento …), owned or not. Outfit styles, houses and
 * companions have their own rows. Catalog 0.2.15+.
 */
export const CatalogCollectible = z.object({
  ...base,
  ...collectibleFacts,
  /** The tree's sub-category under `category`, when it has one. */
  subcategory: z.string().nullable().default(null),
  /** The game's word for its type (SI_COLLECTIBLECATEGORYTYPE): Mount, Non-Combat Pet, Costume … */
  kind: z.string().nullable().default(null),
  /** Its index in the game's tree: the order of categories and sub-categories. */
  order: z.number().int().nonnegative().nullable().optional(),
  /** GetCollectibleSortOrder: how the game orders collectibles inside a category, before name. Catalog 0.2.16+. */
  sortOrder: z.number().int().nullable().optional().catch(undefined),
  /** The game lists it only once unlocked (GetCollectibleHideMode). */
  hiddenWhenLocked: z.boolean().nullable().optional(),
});
export type CatalogCollectible = z.infer<typeof CatalogCollectible>;

/** A provisioning dish and the buff it gives, from the game's tooltip. Catalog 0.2.5+. */
export const CatalogFood = z.object({
  ...base,
  itemId: z.number().int().nonnegative(),
  recipeList: z.string().default(""),
  quality: z.number().int().nonnegative().nullable().default(null),
  /** "Food" or "Drink", as the game types the dish. */
  kind: z.string().nullable().default(null),
  subtype: z.string().nullable().default(null),
  buffName: z.string().nullable().default(null),
  buff: z.string().default(""),
  icon: z.string().nullable().default(null),
});
export type CatalogFood = z.infer<typeof CatalogFood>;

/**
 * A provisioning recipe or furnishing plan, as the game's crafting station
 * and tooltip describe it (Catalog 0.2.11+). Keyed by what it makes:
 * `recipe-<result item id>`. The game doesn't say where a plan drops.
 */
const RecipeItem = z.object({
  itemId: z.number().int().positive().nullable().optional().catch(undefined),
  name: z.string().default(""),
  icon: z.string().nullable().optional(),
  quantity: z.number().int().nonnegative().nullable().optional(),
  quality: z.number().int().nonnegative().nullable().optional(),
});
export const CatalogRecipe = z.object({
  ...base,
  list: z.string().nullable().default(null),
  kind: z.enum(["provisioning", "furnishing"]).default("provisioning"),
  /** Nirnside's key for the craft whose station makes it (blacksmithing, clothing, …). */
  craft: z.string().nullable().default(null),
  /** The game's name for that craft ("Jewelry Crafting"). */
  craftName: z.string().nullable().default(null),
  /** "Requires Recipe Quality N". */
  qualityReq: z.number().int().nonnegative().nullable().default(null),
  levelReq: z.number().int().nonnegative().nullable().default(null),
  /** "Requires Metalworking 3": the craft, its level passive's name, and the level. */
  requires: z
    .array(z.object({ craft: z.string().nullable().optional(), passive: z.string().nullable().optional(), level: z.number().int().positive() }))
    .default([])
    .catch([]),
  /** Named only for recipes the scanning character knows; blanks from older scans are dropped. */
  ingredients: z
    .array(RecipeItem)
    .default([])
    .catch([])
    .transform((list) => list.filter((i) => i.name && (i.quantity ?? 0) > 0)),
  result: RecipeItem.extend({
    stack: z.number().int().positive().nullable().optional(),
    sellPrice: z.number().int().nonnegative().nullable().optional(),
    flavor: z.string().nullable().optional(),
  }).nullable().default(null).catch(null),
  /** Where the game files a furnishing, its theme and placement limit. */
  furnishing: z
    .object({
      category: z.string().nullable().optional(),
      subcategory: z.string().nullable().optional(),
      theme: z.string().nullable().optional(),
      limit: z.string().nullable().optional(),
    })
    .nullable()
    .default(null)
    .catch(null),
});
export type CatalogRecipe = z.infer<typeof CatalogRecipe>;

/** A domain -> entries bundle, as stored in the reference JSON seeds. */
export const CatalogBundle = z.object({
  patch: z.string().default("U50"),
  source: CatalogSource.default("reference"),
  /** When the scan ran (unix seconds), as the catalog addon writes it. */
  generatedAt: z.number().nullable().optional().catch(undefined),
  sets: z.array(CatalogSet).default([]),
  skillLines: z.array(CatalogSkillLine).default([]),
  skills: z.array(CatalogSkill).default([]),
  cp: z.array(CatalogCPStar).default([]),
  grimoires: z.array(CatalogGrimoire).default([]),
  scripts: z.array(CatalogScript).default([]),
  achievements: z.array(CatalogAchievement).default([]),
  mundus: z.array(CatalogMundus).default([]),
  food: z.array(CatalogFood).default([]),
  recipes: z.array(CatalogRecipe).default([]).catch([]),
  /** Catalog 0.2.14+. */
  houses: z.array(CatalogHouse).default([]).catch([]),
  companions: z.array(CatalogCompanion).default([]).catch([]),
  /** Catalog 0.2.15+. */
  collectibles: z.array(CatalogCollectible).default([]).catch([]),
});
export type CatalogBundle = z.infer<typeof CatalogBundle>;

export const SOURCE_RANK: Record<CatalogSource, number> = {
  ingame: 4,
  published: 3,
  community: 2,
  reference: 1,
};

/**
 * Whether an incoming entry may replace a stored one. Between two reads of
 * the game, the newer patch wins whoever scanned (rules file §1: the catalog
 * is never frozen at an old update), so a player's scan from before a patch
 * gives way to Nirnside's scan of the new one, and an old scan file lying in
 * SavedVariables cannot undo it. On the same patch, or when a label names no
 * API version, the better source wins: the player's own scan over Nirnside's,
 * the game over everything else.
 */
export function replaces(
  incoming: { source: string; patch?: string | null },
  existing: { source: string; patch?: string | null },
): boolean {
  if (fromGame(incoming.source) && fromGame(existing.source)) {
    const next = apiOf(incoming.patch);
    const prev = apiOf(existing.patch);
    if (next != null && prev != null && next !== prev) return next > prev;
  }
  const rank = (s: string) => SOURCE_RANK[s as CatalogSource] ?? 1;
  return rank(incoming.source) >= rank(existing.source);
}
