import type { Day, RaidPlan, SeatProblem } from "@/lib/game/raids";
import type { GearPlace } from "@/lib/game/setup-ready";

/** What the raid calendar and a raid's own page share. */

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

/** "Every week on Fridays at 20:00, from 11 Dec" or "Friday 11 December 2026 at 20:00". */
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

export const PROBLEM_WORDS: Record<SeatProblem, string> = {
  "character-gone": "This character is no longer on the account.",
  "no-setups": "This character's save has no Wizard's Wardrobe setups. Open Wizard's Wardrobe on it in game, then log out.",
  "not-linked": "No Wizard's Wardrobe page linked yet.",
  "page-gone": "The linked page is no longer in this character's Wizard's Wardrobe.",
};

/** A raid's address, in Atlas's form; each look's shell maps it to its own. */
export function raidHref(id: string): string {
  return `/raids/${encodeURIComponent(id)}`;
}
