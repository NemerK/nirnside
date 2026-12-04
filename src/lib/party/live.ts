/**
 * What an open window needs to stay current by itself: the revision of the
 * data it was drawn from, and the next moment its picture changes with no
 * new data at all (a research finishing, a lesson opening, a buff running
 * out, the daily reset, midnight on the player's own clock).
 */
import { resetClock } from "../db/game-knowledge";
import { liveRev } from "../db/live";
import { getAccount } from "../db/queries";
import { currentUnix } from "../game/daily-reset";
import { nextMoment, readSky } from "../orrery/events";
import { motionCharacters } from "./data";

export interface LiveState {
  rev: number;
  /** Unix seconds; null when it cannot be worked out. */
  next: number | null;
}

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

function nextMidnight(): number {
  const at = new Date();
  at.setHours(24, 0, 0, 0);
  return Math.floor(at.getTime() / 1000);
}

export function liveState(): LiveState {
  const now = currentUnix();
  const next = safe(() => {
    const region = safe(() => getAccount()?.region, undefined);
    const clock = safe(() => resetClock(region === "NA" ? "NA" : "EU"), "EU" as const);
    return Math.min(nextMoment(readSky(motionCharacters(), now, clock, () => "")), nextMidnight());
  }, null);
  return { rev: liveRev(), next };
}
