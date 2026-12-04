import type { Day, RaidPlan, SeatProblem } from "@/lib/game/raids";
import type { GearPlace, PlacedPiece } from "@/lib/game/setup-ready";

/** What the calendar and its windows share. */

export const PANEL = "rounded-xl border border-border bg-surface/70";

const at = (day: Day) => new Date(`${day}T00:00:00Z`);

/** "Fri 11 Dec" */
export function dayWords(day: Day): string {
  return at(day).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** "Friday 11 December 2026" */
export function dayLong(day: Day): string {
  return at(day).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** "December 2026" */
export function monthWords(month: string): string {
  return at(`${month}-01`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** "Fridays" */
export function weekdayPlural(day: Day): string {
  return `${at(day).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })}s`;
}

/** "Mon" … for the calendar's head, from any day. */
export function weekdayShort(day: Day): string {
  return at(day).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
}

/** "Fridays at 20:00, every week from Fri 11 Dec" or "Friday 11 December 2026 at 20:00". */
export function whenWords(raid: Pick<RaidPlan, "day" | "time" | "repeat">): string {
  return raid.repeat === "weekly" ? `${weekdayPlural(raid.day)} at ${raid.time}, every week from ${dayWords(raid.day)}` : `${dayLong(raid.day)} at ${raid.time}`;
}

export const PLACE_LABEL: Record<GearPlace | "unknown", string> = {
  worn: "Worn",
  bag: "In the bag",
  bank: "In the bank",
  elsewhere: "Not on this character",
  unknown: "Not read yet",
};

/** Where a piece is, in words: on its character, in the bank, on another character by name, or on none. */
export function pieceWhere(piece: PlacedPiece): string {
  if (piece.place == null) return PLACE_LABEL.unknown;
  if (piece.place !== "elsewhere") return PLACE_LABEL[piece.place];
  if (piece.holder) return `On ${piece.holder.name}, ${piece.holder.place === "worn" ? "worn" : "in the bag"}`;
  return "On no character, not in the bank";
}

export const PROBLEM_WORDS: Record<SeatProblem, string> = {
  "character-gone": "This character is no longer on the account.",
  "no-setups": "This character's save has no Wizard's Wardrobe setups. Open Wizard's Wardrobe on it in game, then log out.",
  "not-linked": "No Wizard's Wardrobe page linked, so there is no gear to check.",
  "page-gone": "The linked page is no longer in this character's Wizard's Wardrobe.",
};
