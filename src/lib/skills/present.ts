import type { LineTick } from "./complete";
import type { CatalogSource } from "../catalog/schema";
import { isExcludedSkillLine } from "../game/vengeance";
import type { MorphSlot, SkillLine, SkillMorph } from "../snapshot/schema";
import {
  abilityIsKnown,
  displayAbility,
  morphSlotPurchased,
  romanRank,
  slotLabel,
  xpProgress,
} from "./ability";
import { resolveSkillIcon, skillIconByName } from "../icons/skill-icons";
import { isClassMasteryLineName, keepClassMasteryForCharacter } from "../game/class-mastery";

export type LoreHit = {
  icon: string | null;
  description: string;
  source: CatalogSource;
};

export type LoreIndex = Map<string, LoreHit>;

export type AbilitySlotView = {
  slot: number;
  label: string;
  name: string;
  purchased: boolean;
  rank: number | null;
  rankLabel: string;
  current: boolean;
  icon: string | null;
  description: string;
  descriptionSource: CatalogSource | "unknown";
  xp: { value: number; max: number } | null;
};

export type AbilityView = {
  name: string;
  purchased: boolean;
  passive: boolean;
  showingMorph: boolean;
  skillStyle: string | null;
  rank: number;
  maxRank: number | null;
  icon: string | null;
  description: string;
  descriptionSource: CatalogSource | "unknown";
  morphs: AbilitySlotView[];
  /** Scribing / crafted ability (grimoire). No morphs; scripts are the slots. */
  crafted: boolean;
  scribed: boolean;
  scripts: string[];
};

export type SkillLineView = {
  /** Stable within one skill book. Class Mastery lines share a display name. */
  id: string;
  name: string;
  category: string;
  rank: number;
  subclassed: boolean;
  classMastery: boolean;
  /** Catalog class for this line. A subclassed line keeps the class that owns it. */
  owningClass: string | null;
  href: string | null;
  abilities: AbilityView[];
  /**
   * Vampire and Werewolf: whether the curse is on as of the last save, and
   * where the line is shown from what Nirnside kept, when it was read
   * (`game/curses.ts`). The page sets it; a line that is no curse has none.
   */
  curse?: { active: boolean; kept: boolean; asOf: number | null } | null;
  /**
   * The line's tick, in the way the player chose (`skills/complete.ts`,
   * Setup's `planTicks`). The page sets it, since the plan is the page's to
   * read; null where the line carries no mark. Left out, the book counts
   * the line's skills itself.
   */
  tick?: LineTick | null;
};

export type SkillCategoryView = {
  name: string;
  lines: SkillLineView[];
};

/** In-game skills window order. Unknown categories follow at the end. */
export const SKILL_CATEGORY_ORDER = [
  "Class",
  "Weapon",
  "Armor",
  "World",
  "Guild",
  "Alliance War",
  "Racial",
  "Craft",
  "Scribing",
];

export function loreKey(name: string): string {
  return name.trim().toLowerCase();
}

export function firstIcon(...candidates: Array<string | null | undefined>): string | null {
  for (const c of candidates) {
    if (c && c.trim()) return c;
  }
  return null;
}

/**
 * Snapshot (in-game) wins over catalog. Empty snapshot fields fall through to
 * the catalog hit. Never invent a description — unknown stays empty.
 */
export function mergeLore(
  snapshot: { icon?: string | null; description?: string | null },
  hit: LoreHit | undefined,
): { icon: string | null; description: string; source: CatalogSource | "unknown" } {
  const icon = firstIcon(snapshot.icon, hit?.icon);
  const description = (snapshot.description && snapshot.description.trim()) || hit?.description || "";
  let source: CatalogSource | "unknown" = "unknown";
  if (snapshot.description && snapshot.description.trim()) source = "ingame";
  else if (hit?.description) source = hit.source;
  return { icon, description, source };
}

export function presentAbility(ability: SkillMorph, lore: LoreIndex): AbilityView {
  const known = abilityIsKnown(ability);
  const face = displayAbility(ability);
  const faceHit = lore.get(loreKey(face.name));
  const slots = ability.morphs ?? [];
  const currentSlot = slots.find((s) => s.slot === face.morphSlot);
  const anySlotIcon = slots.find((s) => s.icon && s.icon.trim())?.icon;
  const morphNames = slots.map((s) => s.name);
  const merged = mergeLore(
    {
      icon: currentSlot?.icon ?? ability.icon ?? anySlotIcon,
      description: currentSlot?.description ?? ability.description,
    },
    faceHit,
  );
  // Last resort: the bundled community name→icon map. Never overrides a real
  // snapshot or catalog icon, so in-game data still wins.
  const icon = merged.icon ?? resolveSkillIcon(face.name, [...morphNames, ability.name]);

  const morphs: AbilitySlotView[] = (ability.morphs ?? []).map((slot) => presentSlot(slot, face.morphSlot, known, lore));

  return {
    name: face.name,
    purchased: known,
    passive: ability.passive === true,
    showingMorph: face.showingMorph,
    skillStyle: ability.skillStyle,
    rank: ability.rank,
    maxRank: ability.maxRank ?? null,
    icon,
    description: merged.description,
    descriptionSource: merged.source,
    morphs,
    crafted: ability.crafted === true,
    scribed: ability.scribed === true,
    scripts: ability.scripts ?? [],
  };
}

function presentSlot(slot: MorphSlot, currentSlot: number | null, abilityKnown: boolean, lore: LoreIndex): AbilitySlotView {
  const hit = lore.get(loreKey(slot.name));
  const merged = mergeLore({ icon: slot.icon, description: slot.description }, hit);
  const icon = merged.icon ?? skillIconByName(slot.name);
  // Rank is shown even when the slot is not purchased, so a leveled ability
  // still reads its level. 0 (never leveled) and null (not captured) both show
  // as an em dash. Purchase status stays separate so a rank never implies the
  // skill is owned.
  const rank = slot.rank == null ? null : slot.rank;
  return {
    slot: slot.slot,
    label: slotLabel(slot.slot),
    name: slot.name,
    purchased: morphSlotPurchased(slot),
    rank,
    rankLabel: romanRank(rank),
    current: abilityKnown && currentSlot === slot.slot,
    icon,
    description: merged.description,
    descriptionSource: merged.source,
    xp: morphSlotPurchased(slot) ? xpProgress(slot) : null,
  };
}

function skillLineViewId(line: SkillLine, index: number, characterClass?: string | null): string {
  const classMastery = line.classMastery === true || isClassMasteryLineName(line.name);
  if (classMastery) {
    const cls = (line.className || characterClass || "").trim().toLowerCase();
    const face = line.abilities[0]?.name?.trim().toLowerCase() || String(index);
    return cls ? `class-mastery:${cls}:${face}` : `class-mastery:${face}`;
  }
  return `${line.category || "Skill"}::${line.name}`;
}

export function presentSkillBook(
  lines: SkillLine[],
  lore: LoreIndex,
  hrefFor: (lineName: string) => string | null,
  characterClass?: string | null,
  lineClass?: (lineName: string) => string | null,
): SkillCategoryView[] {
  const filtered = keepClassMasteryForCharacter(lines, characterClass).filter((l) => !isExcludedSkillLine(l));
  const byCat = new Map<string, SkillLineView[]>();
  filtered.forEach((line, index) => {
    const cat = line.category || "Skill";
    const list = byCat.get(cat) ?? [];
    const classMastery = line.classMastery === true || isClassMasteryLineName(line.name);
    const lookedUp = lineClass?.(line.name)?.trim() || null;
    const nativeClass = cat.trim().toLowerCase() === "class" ? characterClass?.trim() || line.className?.trim() || null : null;
    const owningClass = line.subclassed ? line.className?.trim() || lookedUp : nativeClass;
    list.push({
      id: skillLineViewId(line, index, characterClass),
      name: line.name,
      category: cat,
      rank: line.rank,
      subclassed: line.subclassed,
      classMastery,
      owningClass: owningClass || null,
      href: hrefFor(line.name),
      abilities: line.abilities.map((a) => presentAbility(a, lore)),
    });
    byCat.set(cat, list);
  });

  const names = [...byCat.keys()].sort((a, b) => {
    const ia = SKILL_CATEGORY_ORDER.indexOf(a);
    const ib = SKILL_CATEGORY_ORDER.indexOf(b);
    const oa = ia === -1 ? SKILL_CATEGORY_ORDER.length : ia;
    const ob = ib === -1 ? SKILL_CATEGORY_ORDER.length : ib;
    if (oa !== ob) return oa - ob;
    return a.localeCompare(b);
  });

  return names.map((name) => ({ name, lines: byCat.get(name) ?? [] }));
}
