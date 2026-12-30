import type { OfficialRoleId } from "../roles/types";

/**
 * What the Aspect look draws a character as: their class, by the key its
 * effects are filed under (components/aspect/fx-data.ts), and the role
 * the player gave them, by the class the stylesheet shows it with.
 *
 * The class is the character's own, as their save names it. With
 * subclassing a character may have swapped skill lines; the look goes by
 * the class all the same, which is what the game calls them.
 */
export type AspectClass = "templar" | "dk" | "sorc" | "nb" | "warden" | "necro" | "arc";

const BY_NAME: Record<string, AspectClass> = {
  templar: "templar",
  dragonknight: "dk",
  sorcerer: "sorc",
  nightblade: "nb",
  warden: "warden",
  necromancer: "necro",
  arcanist: "arc",
};

/** The class's key, or null for a class this look has no picture for (a new class, or a save with none). */
export function aspectClass(className: string | null | undefined): AspectClass | null {
  return BY_NAME[(className ?? "").trim().toLowerCase()] ?? null;
}

/** The role's class in the stylesheet: `r-all` is the class alone, for a character with none of Nirnside's own roles. */
export function aspectRoleClass(role: OfficialRoleId | null | undefined): "r-dd" | "r-tank" | "r-heal" | "r-all" {
  return role === "dd" ? "r-dd" : role === "tank" ? "r-tank" : role === "healer" ? "r-heal" : "r-all";
}

/** Each class's light: the first is the look's accent on that character's pages. Chosen for this look; `classColor` stays the game's hue. */
export const ASPECT_LIGHT: Record<AspectClass, { a: string; b: string }> = {
  templar: { a: "#ffd27a", b: "#fff4d6" },
  dk: { a: "#ff6a2b", b: "#ffc15a" },
  sorc: { a: "#9a7bff", b: "#c4ebff" },
  nb: { a: "#f0405c", b: "#4a0a1c" },
  warden: { a: "#6fdc8c", b: "#c4ecff" },
  necro: { a: "#7fd8e8", b: "#d2c6ff" },
  arc: { a: "#4dff88", b: "#b8ffd4" },
};

/** A class as the game names it, for words about a line borrowed from it. */
export const ASPECT_CLASS_WORDS: Record<AspectClass, string> = { templar: "Templar", dk: "Dragonknight", sorc: "Sorcerer", nb: "Nightblade", warden: "Warden", necro: "Necromancer", arc: "Arcanist" };

export const ROLE_WORDS: Record<OfficialRoleId, string> = { dd: "Damage Dealer", tank: "Tank", healer: "Healer" };
