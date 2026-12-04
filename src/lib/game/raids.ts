import { PITHKA_ARENAS, PITHKA_BASE_DUNGEONS, PITHKA_TRIALS, PITHKA_TRIFECTA_DUNGEONS } from "./pithka";
import { GROUP_DUNGEONS } from "./skill-point-dungeons";
import { readReadiness, type PlacedPiece, type Readiness, type ReadyState } from "./setup-ready";

/**
 * The calendar of raids and dungeons: what the player plans to run and
 * when, which character goes, and which Wizard's Wardrobe page it brings.
 *
 * Everything here is the player's own plan (source `player`), kept in
 * Nirnside and never touched by an import. The one thing read from the
 * game is whether a linked setup's gear is on the character
 * (`setup-ready.ts`). Builds are made in one place only, Wizard's
 * Wardrobe (owner, December 2026): a raid points at setups there and
 * holds no gear of its own.
 *
 * A day is "YYYY-MM-DD" and a time "HH:MM", both as the player's own clock
 * shows them. Nothing here reads the clock: callers say what today is.
 */

export type Day = string;

export interface RaidSeat {
  characterId: string;
  /** Wizard's Wardrobe zone tag of the linked page (GEN, CR, …); null while nothing is linked. */
  zone: string | null;
  pageId: number | null;
  pageName: string;
  /** The setups picked from the page; null means every setup on it. */
  setups: { index: number; name: string }[] | null;
}

export interface RaidPlan {
  title: string;
  day: Day;
  time: string;
  repeat: "none" | "weekly";
  note: string;
  seats: RaidSeat[];
}

export interface Raid extends RaidPlan {
  id: string;
  createdAt: number;
}

export const RAID_LIMITS = { title: 80, note: 600, seats: 24 } as const;

/* ───────────────────────── what can be run ───────────────────────── */

export type ActivityKind = "trial" | "arena" | "dungeon";

export interface Activity {
  name: string;
  kind: ActivityKind;
  /** The abbreviation players use (CR, vSS without its v, FG1). */
  short: string | null;
}

export const ACTIVITY_KIND_LABEL: Record<ActivityKind | "other", string> = { trial: "Trial", arena: "Arena", dungeon: "Dungeon", other: "Other" };

const DUNGEON_SHORT = new Map([...PITHKA_TRIFECTA_DUNGEONS, ...PITHKA_BASE_DUNGEONS].map((d) => [d.name, d.abbv]));

/**
 * Everything the calendar offers to run, from the model's own lists (no
 * copy of them here): the trials and arenas as the content-achievement
 * model lists them (`pithka.ts`), and every group dungeon as the skill
 * point model does (`skill-point-dungeons.ts`), each with the
 * abbreviation `pithka.ts` gives it.
 */
export const ACTIVITIES: Activity[] = [
  ...PITHKA_TRIALS.map((t): Activity => ({ name: t.name, kind: "trial", short: t.abbv })),
  ...PITHKA_ARENAS.map((a): Activity => ({ name: a.name, kind: "arena", short: a.abbv })),
  ...GROUP_DUNGEONS.map((d): Activity => ({ name: d[0], kind: "dungeon", short: DUNGEON_SHORT.get(d[0]) ?? null })),
];

function plain(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** The activity a raid's name is, when it is one from the list. */
export function activityOf(title: string): Activity | null {
  const want = plain(title);
  return want ? (ACTIVITIES.find((a) => plain(a.name) === want) ?? null) : null;
}

export function raidKind(title: string): ActivityKind | "other" {
  return activityOf(title)?.kind ?? "other";
}

/**
 * Search the list as a player types: by abbreviation ("cr", "vss", "fg1":
 * a leading v or n for veteran or normal is let through), by the start of
 * the name, by the start of any of its words, then anywhere in it. The
 * best matches first; the list's own order inside each rank. An empty
 * search is the whole list.
 */
export function searchActivities(query: string): Activity[] {
  const q = plain(query);
  if (!q) return ACTIVITIES;
  const tight = q.replace(/ /g, "");
  const tokens = q.split(" ");
  const rank = (a: Activity): number | null => {
    const short = a.short?.toLowerCase() ?? "";
    const name = plain(a.name);
    const words = name.split(" ");
    if (short && (short === tight || (/^[vn]/.test(tight) && short === tight.slice(1)))) return 0;
    if (name.startsWith(q)) return 1;
    if (short && short.startsWith(tight)) return 2;
    if (tokens.every((t) => words.some((w) => w.startsWith(t)))) return 3;
    if (name.includes(q)) return 4;
    return null;
  };
  return ACTIVITIES.map((a, i) => ({ a, i, r: rank(a) }))
    .filter((x): x is { a: Activity; i: number; r: number } => x.r != null)
    .sort((x, y) => x.r - y.r || x.i - y.i)
    .map((x) => x.a);
}

/* ───────────────────────── days ───────────────────────── */

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS = 86_400_000;

function dayNumber(day: Day): number {
  const m = DAY.exec(day);
  if (!m) return NaN;
  return Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS);
}

function fromNumber(n: number): Day {
  return new Date(n * MS).toISOString().slice(0, 10);
}

export function isDay(value: unknown): value is Day {
  return typeof value === "string" && DAY.test(value) && fromNumber(dayNumber(value)) === value;
}

export function isTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function addDays(day: Day, n: number): Day {
  return fromNumber(dayNumber(day) + n);
}

/** 0 is Sunday. */
export function weekday(day: Day): number {
  return new Date(dayNumber(day) * MS).getUTCDay();
}

/** The player's own day and time, from their clock. */
export function localNow(now: Date = new Date()): { day: Day; time: string; month: string } {
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return { day, time: `${pad(now.getHours())}:${pad(now.getMinutes())}`, month: day.slice(0, 7) };
}

export function isMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1 + n, 1));
  return at.toISOString().slice(0, 7);
}

/**
 * The weeks a month's page shows: whole weeks from `weekStart` (0 Sunday,
 * 1 Monday, …), so the first and last rows may hold days of the months
 * beside it.
 */
export function monthWeeks(month: string, weekStart: number): Day[][] {
  const first = `${month}-01`;
  const last = addDays(`${addMonths(month, 1)}-01`, -1);
  const start = addDays(first, -((weekday(first) - weekStart + 7) % 7));
  const weeks: Day[][] = [];
  for (let at = start; at <= last; at = addDays(at, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(at, i)));
  }
  return weeks;
}

/* ───────────────────────── when a raid is ───────────────────────── */

/** The days a raid falls on between two days, both counted. */
export function raidDays(raid: Pick<RaidPlan, "day" | "repeat">, from: Day, to: Day): Day[] {
  if (!isDay(raid.day) || from > to) return [];
  if (raid.repeat !== "weekly") return raid.day >= from && raid.day <= to ? [raid.day] : [];
  let at = raid.day;
  if (at < from) at = addDays(at, Math.ceil((dayNumber(from) - dayNumber(at)) / 7) * 7);
  const days: Day[] = [];
  for (; at <= to; at = addDays(at, 7)) days.push(at);
  return days;
}

/** The next day a raid falls on, today counted; null when it is over. */
export function nextRaidDay(raid: Pick<RaidPlan, "day" | "repeat">, today: Day): Day | null {
  if (!isDay(raid.day)) return null;
  if (raid.day >= today) return raid.day;
  if (raid.repeat !== "weekly") return null;
  return raidDays(raid, today, addDays(today, 6))[0] ?? null;
}

/** "today", "tomorrow", "in 5 days", "3 days ago". */
export function dayDistance(day: Day, today: Day): string {
  const n = dayNumber(day) - dayNumber(today);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

/* ───────────────────────── what the player typed ───────────────────────── */

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function seat(value: unknown): RaidSeat | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const characterId = clean(v.characterId, 40);
  if (!characterId) return null;
  const zone = clean(v.zone, 24) || null;
  const pageId = typeof v.pageId === "number" && Number.isInteger(v.pageId) && v.pageId >= 0 ? v.pageId : null;
  const setups = Array.isArray(v.setups)
    ? v.setups
        .map((s) => (s && typeof s === "object" ? (s as Record<string, unknown>) : null))
        .filter((s): s is Record<string, unknown> => s != null && typeof s.index === "number" && Number.isInteger(s.index) && s.index >= 0)
        .map((s) => ({ index: s.index as number, name: clean(s.name, 120) }))
        .slice(0, 60)
    : null;
  return { characterId, zone, pageId: zone ? pageId : null, pageName: zone ? clean(v.pageName, 120) : "", setups: zone ? setups : null };
}

/** A raid as the player entered it, tidied; or what is wrong with it, in words. */
export function normalizeRaid(value: unknown): { plan: RaidPlan } | { error: string } {
  if (!value || typeof value !== "object") return { error: "Nothing to save." };
  const v = value as Record<string, unknown>;
  const title = clean(v.title, RAID_LIMITS.title);
  if (!title) return { error: "Pick what to run." };
  if (!isDay(v.day)) return { error: "Pick the day." };
  if (!isTime(v.time)) return { error: "Pick the time." };
  const note = typeof v.note === "string" ? v.note.trim().slice(0, RAID_LIMITS.note) : "";
  const seats = (Array.isArray(v.seats) ? v.seats : []).map(seat).filter((s): s is RaidSeat => s != null).slice(0, RAID_LIMITS.seats);
  return { plan: { title, day: v.day, time: v.time, repeat: v.repeat === "weekly" ? "weekly" : "none", note, seats } };
}

/* ───────────────────────── a seat against Wizard's Wardrobe ───────────────────────── */

export interface SetupOption {
  index: number;
  name: string;
  pieces: PlacedPiece[];
}

export interface PageOption {
  zone: string;
  zoneName: string;
  pageId: number | null;
  /** The name Wizard's Wardrobe saved; may be empty. */
  pageName: string;
  /** What to call it on screen. */
  title: string;
  setups: SetupOption[];
}

export interface CharacterOption {
  id: string;
  name: string;
  className: string;
  lastSeen: number | null;
  /** Whether the character's save has any Wizard's Wardrobe setups. */
  pages: PageOption[];
}

/** The page a seat points at, as the character's latest save has it. */
export function findPage(pages: PageOption[], seat: Pick<RaidSeat, "zone" | "pageId" | "pageName">): PageOption | null {
  if (!seat.zone) return null;
  const inZone = pages.filter((p) => p.zone === seat.zone);
  const exact = inZone.find((p) => p.pageId === seat.pageId && p.pageName === seat.pageName);
  if (exact) return exact;
  // A page keeps its name when pages before it are removed; an unnamed one is known by its number only.
  const named = seat.pageName ? inZone.filter((p) => p.pageName === seat.pageName) : [];
  if (named.length === 1) return named[0];
  return inZone.find((p) => p.pageId === seat.pageId) ?? null;
}

/** A page's own key, for a picker. */
export function pageKey(page: Pick<PageOption, "zone" | "pageId" | "pageName">): string {
  return `${page.zone}\u0000${page.pageId ?? ""}\u0000${page.pageName}`;
}

export type SeatProblem = "character-gone" | "no-setups" | "not-linked" | "page-gone";

export interface SeatReading {
  seat: RaidSeat;
  character: CharacterOption | null;
  page: PageOption | null;
  /** The setups counted. */
  setups: SetupOption[];
  /** Picked setups that are no longer on the page. */
  lost: string[];
  problem: SeatProblem | null;
  readiness: Readiness;
}

/** One seat: the character, the linked setups as the latest save has them, and whether their gear is on the character. */
export function readSeat(seat: RaidSeat, characters: CharacterOption[]): SeatReading {
  const character = characters.find((c) => c.id === seat.characterId) ?? null;
  const none = (problem: SeatProblem, page: PageOption | null = null): SeatReading => ({ seat, character, page, setups: [], lost: [], problem, readiness: readReadiness([]) });
  if (!character) return none("character-gone");
  if (!seat.zone) return none(character.pages.length === 0 ? "no-setups" : "not-linked");
  const page = findPage(character.pages, seat);
  if (!page) return none("page-gone");

  let setups = page.setups;
  const lost: string[] = [];
  if (seat.setups) {
    const picked: SetupOption[] = [];
    for (const want of seat.setups) {
      const at = page.setups.find((s) => s.index === want.index && s.name === want.name) ?? page.setups.find((s) => s.name === want.name && !picked.includes(s));
      if (at && !picked.includes(at)) picked.push(at);
      else if (!at) lost.push(want.name || `Setup ${want.index + 1}`);
    }
    setups = picked;
  }
  const readiness = readReadiness(setups.map((s) => s.pieces));
  // A setup that is gone cannot be called ready.
  if (lost.length > 0 && readiness.state === "ready") readiness.state = "unknown";
  return { seat, character, page, setups, lost, problem: null, readiness };
}

/**
 * A run is checked only where a character and a Wizard's Wardrobe page
 * are both linked: ready when every such character is, "empty" (nothing
 * to check, so no mark) when none is linked.
 */
export function raidState(seats: SeatReading[]): ReadyState {
  const states = seats.filter((s) => s.problem !== "not-linked" && s.problem !== "no-setups").map((s) => (s.problem ? "unknown" : s.readiness.state === "empty" ? "unknown" : s.readiness.state));
  if (states.length === 0) return "empty";
  if (states.includes("not-ready")) return "not-ready";
  if (states.includes("unknown")) return "unknown";
  return "ready";
}

export const READY_LABEL: Record<ReadyState, string> = {
  ready: "Ready",
  "not-ready": "Not ready",
  unknown: "Can't tell yet",
  empty: "Nothing to check",
};
