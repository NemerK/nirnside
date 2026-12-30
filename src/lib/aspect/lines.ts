import type { OfficialRoleId } from "../roles/types";
import type { AspectClass } from "./classes";

/**
 * The twenty-one class skill lines, as the Aspect and Prism looks draw a
 * character who plays borrowed ones (subclassing; game/classes.ts has the
 * rules). Pure.
 *
 * A line is known by the name the game gives it, because a save carries a
 * line's name and not its id. A name this list does not hold (a new line,
 * or a save written in another language) gives no key, and the character
 * is then drawn as their class alone: nothing is guessed.
 *
 * `role` is the role a line mostly serves, by the builds players run in
 * late 2026 (damage: Assassination, Herald of the Tome, Grave Lord; tank:
 * Soldier of Apocrypha, Bone Tyrant, Winter's Embrace; healer: Green
 * Balance, Curative Runeforms…). It is Nirnside's own reading, used for one
 * thing only: choosing which of two own lines leads the picture. It says
 * nothing about the game and nothing reads it as the game's state.
 */
export const LINES = {
  aedric: { cls: "templar", name: "Aedric Spear", role: "dd" },
  dawn: { cls: "templar", name: "Dawn's Wrath", role: "dd" },
  restoring: { cls: "templar", name: "Restoring Light", role: "healer" },
  ardent: { cls: "dk", name: "Ardent Flame", role: "dd" },
  draconic: { cls: "dk", name: "Draconic Power", role: "tank" },
  earthen: { cls: "dk", name: "Earthen Heart", role: "healer" },
  storm: { cls: "sorc", name: "Storm Calling", role: "dd" },
  dark: { cls: "sorc", name: "Dark Magic", role: "tank" },
  daedric: { cls: "sorc", name: "Daedric Summoning", role: "healer" },
  assassin: { cls: "nb", name: "Assassination", role: "dd" },
  shadow: { cls: "nb", name: "Shadow", role: "tank" },
  siphoning: { cls: "nb", name: "Siphoning", role: "healer" },
  animal: { cls: "warden", name: "Animal Companions", role: "dd" },
  green: { cls: "warden", name: "Green Balance", role: "healer" },
  winter: { cls: "warden", name: "Winter's Embrace", role: "tank" },
  grave: { cls: "necro", name: "Grave Lord", role: "dd" },
  bone: { cls: "necro", name: "Bone Tyrant", role: "tank" },
  living: { cls: "necro", name: "Living Death", role: "healer" },
  herald: { cls: "arc", name: "Herald of the Tome", role: "dd" },
  soldier: { cls: "arc", name: "Soldier of Apocrypha", role: "tank" },
  curative: { cls: "arc", name: "Curative Runeforms", role: "healer" },
} as const satisfies Record<string, { cls: AspectClass; name: string; role: OfficialRoleId }>;

export type LineKey = keyof typeof LINES;
export const LINE_KEYS = Object.keys(LINES) as LineKey[];

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase().replace(/[’']/g, "'");
const BY_NAME = new Map<string, LineKey>(LINE_KEYS.map((k) => [norm(LINES[k].name), k]));

/** A line's key by the game's name for it, whatever the letter case or kind of apostrophe; null for a name not known here. */
export function lineKey(name: string | null | undefined): LineKey | null {
  return BY_NAME.get(norm(name)) ?? null;
}

/**
 * Where a partner line would rather stand beside the leading one, and how
 * much: behind it (a disc, a field, a great shape) or crossing it (two of
 * something, slashed in and left crossed).
 */
export const PLACE: Record<LineKey, readonly ["back" | "cross", number]> = {
  aedric: ["cross", 3],
  dawn: ["back", 3],
  restoring: ["back", 3],
  ardent: ["cross", 2],
  draconic: ["back", 2],
  earthen: ["back", 1],
  storm: ["cross", 2],
  dark: ["back", 3],
  daedric: ["back", 2],
  assassin: ["cross", 3],
  shadow: ["back", 3],
  siphoning: ["back", 1],
  animal: ["cross", 2],
  green: ["back", 2],
  winter: ["cross", 1],
  grave: ["back", 2],
  bone: ["cross", 2],
  living: ["back", 2],
  herald: ["cross", 2],
  soldier: ["back", 3],
  curative: ["back", 2],
};

/** Which partner stands behind and which crosses: each takes the place it would rather have; where both want the same, the stronger wish keeps it (the first, where they are even). */
export function places(a: LineKey, b: LineKey): { back: LineKey; cross: LineKey } {
  const [pa, pb] = [PLACE[a], PLACE[b]];
  if (pa[0] !== pb[0]) return pa[0] === "back" ? { back: a, cross: b } : { back: b, cross: a };
  const [keep, other] = pa[1] >= pb[1] ? [a, b] : [b, a];
  return pa[0] === "back" ? { back: keep, cross: other } : { back: other, cross: keep };
}

/** The three lines of a character who plays borrowed ones, as one picture: the leading line of their own class, and where the other two stand. */
export interface LineDesign {
  own: AspectClass;
  lead: LineKey;
  back: LineKey;
  cross: LineKey;
  /** The three in the order to name them: the leading line, then the others as the save lists them (own before borrowed). */
  lines: readonly [LineKey, LineKey, LineKey];
}

/** The class lines a save shows equipped (game/classes.ts, `equippedClassLines`): the character's own, and those borrowed. */
export interface EquippedLines {
  own: readonly string[];
  borrowed: readonly string[];
}

/**
 * A character's three lines as a design, or null where there is none to
 * draw: they play their own three, the save does not say, a name is not
 * known, or the three are not a set the game allows (at least one own
 * line, at most two borrowed, no two from the same other class).
 *
 * The leading line is one of their own, because the emblem is their class.
 * With two of their own equipped, the one that serves the role the player
 * gave them leads; with no role, or no such line, the first as the save
 * lists them.
 */
export function lineDesign(cls: AspectClass | null, equipped: EquippedLines | null | undefined, role: OfficialRoleId | null | undefined): LineDesign | null {
  if (!cls || !equipped) return null;
  const own = equipped.own.map(lineKey);
  const borrowed = equipped.borrowed.map(lineKey);
  if (own.includes(null) || borrowed.includes(null)) return null;
  const mine = own as LineKey[];
  const theirs = borrowed as LineKey[];
  if (mine.length < 1 || theirs.length < 1 || theirs.length > 2 || mine.length + theirs.length !== 3) return null;
  if (new Set([...mine, ...theirs]).size !== 3) return null;
  if (mine.some((k) => LINES[k].cls !== cls) || theirs.some((k) => LINES[k].cls === cls)) return null;
  if (new Set(theirs.map((k) => LINES[k].cls)).size !== theirs.length) return null;
  const lead = (role ? mine.find((k) => LINES[k].role === role) : undefined) ?? mine[0];
  const rest = [...mine, ...theirs].filter((k) => k !== lead) as [LineKey, LineKey];
  return { own: cls, lead, ...places(rest[0], rest[1]), lines: [lead, rest[0], rest[1]] };
}

/** How borrowed lines are shown, from the player's two switches (prefs/list.ts): the whole design wins over the signs. */
export type LinesShown = "class" | "signs" | "design";
export function linesShown(prefs: { linesSigns: boolean; linesDesign: boolean }): LinesShown {
  return prefs.linesDesign ? "design" : prefs.linesSigns ? "signs" : "class";
}
