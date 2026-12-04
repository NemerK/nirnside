/**
 * What's in motion on the account, ordered by when it happens: research
 * finishing, riding lessons opening, lasting buffs running out, the daily
 * reset. Every time is counted from the character's last save (principle 6:
 * "as of the last save"), so a timer that passed while logged out shows as
 * ready now, never as negative.
 *
 * Pure: takes characters and the clock, returns events. The Orrery look's
 * sky dial and "next" list both read this one list.
 */
import type { Character } from "@/lib/snapshot/schema";
import { presentResearch } from "@/lib/knowledge/present";
import { readRiding } from "@/lib/game/riding";
import { readBuffs } from "@/lib/game/buffs";
import { nextEsoResetAt, type ResetClock } from "@/lib/game/daily-reset";

export type OrreryEventKind = "research" | "riding" | "buff" | "reset";

export interface OrreryEvent {
  /** Unix seconds. At or before `now` means it has happened and waits for the player. */
  at: number;
  kind: OrreryEventKind;
  characterId: string | null;
  characterName: string | null;
  /** What happens ("Blacksmithing: Axe, Powered"). */
  label: string;
  /** Where to act on it. */
  href: string;
  /** The craft, for research events (colored by `tradeskillColor`). */
  craft?: string;
}

export interface OrrerySky {
  now: number;
  /** The reset that opened the current day and the one that ends it. */
  dayStart: number;
  resetAt: number;
  /** Waiting for the player (happened by `now`), soonest first. */
  ready: OrreryEvent[];
  /** Still to come, soonest first. The reset is always among them. */
  upcoming: OrreryEvent[];
}

const DAY = 86_400;

/** Research finishing on each character, from their last save. Research runs on after logout. */
function researchEvents(c: Character, href: (rest: string) => string): OrreryEvent[] {
  if (c.lastSeen == null) return [];
  return presentResearch(c.research).inProgress.flatMap((r) =>
    r.remainingSeconds == null
      ? []
      : [
          {
            at: c.lastSeen! + r.remainingSeconds,
            kind: "research" as const,
            characterId: c.id,
            characterName: c.name,
            label: `${r.craftName}: ${r.line}, ${r.trait}`,
            href: href("/crafting"),
            craft: r.craft,
          },
        ],
  );
}

/** The next riding lesson, from the game's own timestamp. Left out once fully trained. */
function ridingEvent(c: Character, now: number, href: (rest: string) => string): OrreryEvent[] {
  const r = readRiding(c.riding, now);
  if (!r || r.complete || r.lessonReady == null) return [];
  const at = r.lessonIn == null ? now : now + r.lessonIn;
  // The game gives the exact moment; prefer it over "now" so a lesson that opened while logged out keeps its time.
  const exact = c.riding?.trainableAt ?? null;
  return [{ at: exact ?? at, kind: "riding", characterId: c.id, characterName: c.name, label: "Riding lesson", href: href("") }];
}

/** Lasting buffs with an end (food, potions, Mara): when each runs out. Blessings have no end. */
function buffEvents(c: Character, now: number, href: (rest: string) => string): OrreryEvent[] {
  return readBuffs(c.buffs, now)
    .filter((b) => !b.mundus && b.remaining != null && !b.expired)
    .map((b) => ({
      at: now + (b.remaining ?? 0),
      kind: "buff" as const,
      characterId: c.id,
      characterName: c.name,
      label: `${b.name} runs out`,
      href: href(""),
    }));
}

export function readSky(
  characters: readonly Character[],
  now: number,
  clock: ResetClock,
  hrefFor: (characterId: string, rest: string) => string,
): OrrerySky {
  const resetAt = nextEsoResetAt(now, clock);
  const all: OrreryEvent[] = [];
  for (const c of characters) {
    const href = (rest: string) => hrefFor(c.id, rest);
    all.push(...researchEvents(c, href), ...ridingEvent(c, now, href), ...buffEvents(c, now, href));
  }
  all.push({ at: resetAt, kind: "reset", characterId: null, characterName: null, label: "Daily reset", href: "" });
  all.sort((a, b) => a.at - b.at || (a.characterName ?? "").localeCompare(b.characterName ?? ""));
  return {
    now,
    dayStart: resetAt - DAY,
    resetAt,
    ready: all.filter((e) => e.at <= now),
    upcoming: all.filter((e) => e.at > now),
  };
}

/**
 * The next moment the sky changes on its own: the soonest thing still to
 * come (the reset is always among them). A page drawn before it shows a
 * stale state after it, so open windows redraw when it passes.
 */
export function nextMoment(sky: Pick<OrrerySky, "upcoming" | "resetAt">): number {
  return sky.upcoming[0]?.at ?? sky.resetAt;
}

/** Where on a 24-hour dial a moment falls, with the reset at the top and time running clockwise: 0–1. */
export function dialTurn(at: number, sky: Pick<OrrerySky, "dayStart">): number {
  const t = (((at - sky.dayStart) % DAY) + DAY) % DAY;
  return t / DAY;
}
