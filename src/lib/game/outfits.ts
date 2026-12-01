/**
 * Weight and slot for an outfit style, the way the game's outfit station
 * filters them. The addon reports both when the client exposes them; older
 * snapshots fall back to the piece name, since every motif names its pieces
 * by weight (a light "Hat", a medium "Helmet", a heavy "Helm").
 */

import {
  ARMOR_SLOTS as GAME_SLOTS,
  SLOT_LABEL,
  WEAPON_LABEL,
  WEIGHTS as GAME_WEIGHTS,
  WEIGHT_LABEL,
  parseWornSlot,
  pieceKindFromName,
  pieceSlotFromText,
  weaponFromText,
  type ArmorSlot,
  type Weapon,
  type Weight,
} from "./equipment";

export type { ArmorSlot };
export type OutfitWeight = Weight | "special";
/** Weapon types as the outfit station groups them: one destruction staff. */
export type WeaponKind = Exclude<Weapon, "inferno" | "ice" | "lightning"> | "destruction";

export type OutfitFacets =
  | { kind: "armor"; weight: OutfitWeight; slot: ArmorSlot | null }
  | { kind: "weapon"; weapon: WeaponKind | null };

export const OUTFIT_WEIGHTS: { id: OutfitWeight; label: string }[] = [
  ...GAME_WEIGHTS.map((id) => ({ id, label: WEIGHT_LABEL[id] })),
  { id: "special", label: "Special" },
];

export const OUTFIT_SLOTS: { id: ArmorSlot; label: string }[] = GAME_SLOTS.map((id) => ({ id, label: SLOT_LABEL[id] }));

/** The outfit station groups the three destruction staves as one weapon type. */
export const WEAPON_KINDS: { id: WeaponKind; label: string }[] = [
  ...(["axe", "mace", "sword", "dagger", "battleaxe", "maul", "greatsword", "bow"] as const).map((id) => ({
    id,
    label: WEAPON_LABEL[id],
  })),
  { id: "destruction", label: "Destruction staff" },
  { id: "restoration", label: "Restoration staff" },
  { id: "shield", label: "Shield" },
];

// Costume-like pieces have a slot but no weight: the model's slot-only words (equipment.ts) name it.
function slotOnly(name: string): ArmorSlot | null {
  const piece = pieceSlotFromText(name);
  return piece?.kind === "armor" ? piece.slot : null;
}

function toOutfitWeapon(w: Weapon): WeaponKind {
  return w === "inferno" || w === "ice" || w === "lightning" ? "destruction" : w;
}

export function outfitFacets(
  style: { name: string; weight?: string | null; slot?: string | null },
  categoryName = "",
): OutfitFacets {
  const name = style.name.toLowerCase();
  const cat = categoryName.toLowerCase();
  const addonSlot = (style.slot ?? "").toLowerCase();

  // Weapons: the addon's "weapon…" slot, a weapon category, or a weapon named in the style.
  const named = weaponFromText(name) ?? (/\bstaff\b/.test(name) ? "inferno" : null);
  const fromName = pieceKindFromName(style.name);
  const armorByName = fromName?.kind === "armor" ? fromName : null;
  if (addonSlot.startsWith("weapon") || /weapon/.test(cat) || (named && !armorByName)) {
    const fromAddon = weaponFromText(addonSlot.replace(/^weapon-?/, ""));
    const w = fromAddon ?? named;
    return { kind: "weapon", weapon: w ? toOutfitWeapon(w) : null };
  }

  const reported = (style.weight ?? "").toLowerCase();
  const weight: OutfitWeight =
    (GAME_WEIGHTS as readonly string[]).includes(reported) || reported === "special"
      ? (reported as OutfitWeight)
      : (armorByName?.weight ?? GAME_WEIGHTS.find((w) => cat.includes(w)) ?? "special");
  const slot =
    parseWornSlot(addonSlot) && (GAME_SLOTS as readonly string[]).includes(parseWornSlot(addonSlot)!)
      ? (parseWornSlot(addonSlot) as ArmorSlot)
      : (armorByName?.slot ?? slotOnly(name) ?? (/\b(hat|head)/.test(cat) ? "head" : null));
  return { kind: "armor", weight, slot };
}

// ---------------------------------------------------------------------------
// The outfit book: outfit styles filed the way the game's own window files
// them.
//
// Sources.
//
// | Fact | Where it comes from |
// | --- | --- |
// | Armor Styles and Weapon Styles, and the slots under each | Snapshot: the Collections tree's outfit categories (`parent` from 0.9.55) |
// | The headings inside a slot: Light, Medium, Heavy, Undaunted, Clothing, Signature; Axe, Hammer, Sword, Dagger, Bow, Staff, Shield, Rune | Snapshot 0.9.55+: `GetOutfitStyleVisualArmorType`, `GetOutfitStyleWeaponModelType`, named by `SI_VISUALARMORTYPE` and `SI_WEAPONMODELTYPE` |
// | Their order | The type's number: the game walks both enumerations in order (ESOUI `outfitstylespanel_keyboard.lua`) |
// | Order inside a heading: unlocked first, then item style by name, then the collectible's sort order, then name | ESOUI `collectibledatamanager.lua`, `ZO_SpecializedSortedOutfitStyles` |
// | Armor slots in the order Head, Chest, Shoulders, Hands, Waist, Legs, Feet | The outfit window's own tree (owner's screenshot, December 2026) |
//
// A save older than 0.9.55 has no type words. Its armor is filed by the
// weight it did save (light, medium, heavy; "special" was the game's
// Signature) and its weapons by the weapon named in the style (the
// model's parser); anything else waits under `UNSORTED` rather than being
// guessed. Undaunted and Clothing cannot be told from such a save.
// ---------------------------------------------------------------------------

export const ARMOR_STYLES = "Armor Styles";
export const WEAPON_STYLES = "Weapon Styles";
/** Where a style waits when the save does not say what type it is. */
export const UNSORTED = "Not sorted yet";

/** The outfit window's order for armor slots. */
const BOOK_SLOT_ORDER = ["head", "chest", "shoulders", "hands", "waist", "legs", "feet"];

/** The game's numbers for the types an older save can still name. */
const OLD_WEIGHT_TYPE: Record<string, { name: string; order: number }> = {
  light: { name: "Light", order: 1 },
  medium: { name: "Medium", order: 2 },
  heavy: { name: "Heavy", order: 3 },
  special: { name: "Signature", order: 6 },
};
const OLD_WEAPON_TYPE: Record<WeaponKind, { name: string; order: number }> = {
  axe: { name: "Axe", order: 1 },
  battleaxe: { name: "Axe", order: 1 },
  mace: { name: "Hammer", order: 2 },
  maul: { name: "Hammer", order: 2 },
  sword: { name: "Sword", order: 3 },
  greatsword: { name: "Sword", order: 3 },
  dagger: { name: "Dagger", order: 4 },
  bow: { name: "Bow", order: 5 },
  destruction: { name: "Staff", order: 6 },
  restoration: { name: "Staff", order: 6 },
  shield: { name: "Shield", order: 7 },
};

export interface OutfitStyleFact {
  collectibleId: number;
  name: string;
  icon?: string | null;
  unlocked?: boolean;
  itemStyle?: string | null;
  weight?: string | null;
  slot?: string | null;
  gearType?: string | null;
  gearTypeOrder?: number | null;
  sortOrder?: number | null;
}

export interface OutfitCategoryFact {
  name: string;
  parent?: string | null;
  groups: { name: string; styles: OutfitStyleFact[] }[];
}

export interface OutfitBookStyle {
  collectibleId: number;
  name: string;
  icon: string | null;
  unlocked: boolean;
  /** The item style it belongs to, when the game names one. */
  itemStyle: string | null;
}

export interface OutfitBookSection {
  /** The game's heading: Light, Medium, Heavy, Undaunted… */
  name: string;
  unlocked: number;
  total: number;
  styles: OutfitBookStyle[];
}

export interface OutfitBookSlot {
  /** Head, Chest… or One-Handed, Bow… as the game names the category. */
  name: string;
  unlocked: number;
  total: number;
  sections: OutfitBookSection[];
}

export interface OutfitBookKind {
  name: string;
  unlocked: number;
  total: number;
  slots: OutfitBookSlot[];
}

export interface OutfitBook {
  kinds: OutfitBookKind[];
  unlocked: number;
  total: number;
  /** False when the save predates 0.9.55, so some styles are filed by name or wait unsorted. */
  exact: boolean;
}

function sectionOf(style: OutfitStyleFact, weaponCategory: boolean, category: string): { name: string; order: number } {
  if (style.gearType) return { name: style.gearType, order: style.gearTypeOrder ?? 98 };
  // 0.9.55+ and no word: a style of no type, which the game lists under every heading.
  if (style.gearTypeOrder != null) return { name: "Any type", order: -1 };
  if (weaponCategory) {
    const facets = outfitFacets(style, "weapon");
    const known = facets.kind === "weapon" && facets.weapon ? OLD_WEAPON_TYPE[facets.weapon] : undefined;
    // A name that reads as a bow, staff or shield outside that category is a
    // misreading ("Shieldbreaker Sword"), so it waits rather than being filed wrong.
    const ownCategory = known && ["Bow", "Staff", "Shield"].includes(known.name) ? known.name.toLowerCase() === category.trim().toLowerCase() : true;
    return known && ownCategory ? known : { name: UNSORTED, order: 99 };
  }
  return OLD_WEIGHT_TYPE[(style.weight ?? "").toLowerCase()] ?? { name: UNSORTED, order: 99 };
}

/** The game's order inside a heading. Item style names sort as text, as its lookup table does. */
function byGameOrder(a: OutfitStyleFact, b: OutfitStyleFact): number {
  return (
    Number(b.unlocked === true) - Number(a.unlocked === true) ||
    (a.itemStyle ?? "\uffff").localeCompare(b.itemStyle ?? "\uffff") ||
    (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
    a.name.localeCompare(b.name)
  );
}

export function readOutfitBook(categories: readonly OutfitCategoryFact[] | null | undefined): OutfitBook {
  const kinds = new Map<string, OutfitBookSlot[]>();
  let exact = true;
  const slotRank = new Map<OutfitBookSlot, number>();
  (categories ?? []).forEach((category, index) => {
    const styles = category.groups.flatMap((g) => g.styles);
    if (styles.length === 0) return;
    const weapon = category.parent
      ? /weapon/i.test(category.parent)
      : styles.some((s) => (s.slot ?? "").toLowerCase().startsWith("weapon"));
    const sections = new Map<string, { order: number; styles: OutfitStyleFact[] }>();
    for (const style of styles) {
      if (!style.gearType && style.gearTypeOrder == null) exact = false;
      const where = sectionOf(style, weapon, category.name);
      const section = sections.get(where.name) ?? { order: where.order, styles: [] };
      section.styles.push(style);
      sections.set(where.name, section);
    }
    const slot: OutfitBookSlot = {
      name: category.name,
      unlocked: styles.filter((s) => s.unlocked === true).length,
      total: styles.length,
      sections: [...sections.entries()]
        .sort((a, b) => a[1].order - b[1].order || a[0].localeCompare(b[0]))
        .map(([name, section]) => ({
          name,
          unlocked: section.styles.filter((s) => s.unlocked === true).length,
          total: section.styles.length,
          styles: [...section.styles].sort(byGameOrder).map((s) => ({
            collectibleId: s.collectibleId,
            name: s.name,
            icon: s.icon ?? null,
            unlocked: s.unlocked === true,
            itemStyle: s.itemStyle ?? null,
          })),
        })),
    };
    const known = BOOK_SLOT_ORDER.indexOf(category.name.trim().toLowerCase());
    slotRank.set(slot, weapon || known < 0 ? 100 + index : known);
    const kind = category.parent?.trim() || (weapon ? WEAPON_STYLES : ARMOR_STYLES);
    kinds.set(kind, [...(kinds.get(kind) ?? []), slot]);
  });
  const out: OutfitBookKind[] = [...kinds.entries()]
    // Armor before weapons, as the window lists them.
    .sort((a, b) => Number(/weapon/i.test(a[0])) - Number(/weapon/i.test(b[0])))
    .map(([name, slots]) => {
      const ordered = [...slots].sort((a, b) => slotRank.get(a)! - slotRank.get(b)!);
      return { name, unlocked: ordered.reduce((n, s) => n + s.unlocked, 0), total: ordered.reduce((n, s) => n + s.total, 0), slots: ordered };
    });
  return { kinds: out, unlocked: out.reduce((n, k) => n + k.unlocked, 0), total: out.reduce((n, k) => n + k.total, 0), exact };
}
