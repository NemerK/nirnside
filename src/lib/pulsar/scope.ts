/**
 * Pulsar's scope: everything on a timer, plotted the way a ship's scanner
 * plots contacts.
 *
 * Orrery puts time round a dial. The scope turns that inside out: **time
 * is distance and the character is the bearing**. Every character has a
 * spoke of their own round the circle; a thing on a timer is a blip on its
 * character's spoke, as far from the middle as it is from now. So what is
 * ready sits at the core, what is nearly ready is close in, and one look
 * says who has something waiting and who is about to.
 *
 * The distance is a logarithm of the time left: the next hour takes as
 * much room as the next month, because that is how much it matters. The
 * daily reset is the whole account's, so it is a ring, not a blip.
 *
 * Pure: `readSky`'s moments in, a drawing's numbers out, so it can be
 * tested. `components/pulsar/scope.tsx` draws it. Everything is as of
 * each character's last save, counted from then (principle 6).
 */
import type { OrreryEvent, OrreryEventKind } from "../orrery/events";

export const SCOPE = {
  width: 760,
  height: 640,
  cx: 380,
  cy: 320,
  /** The rim: thirty days out, and anything further. */
  rim: 248,
  /** The core, where the count of what is ready stands. */
  core: 44,
  /** Where what is ready sits: on the core's edge. */
  ready: 62,
  /** Where the future begins. */
  near: 86,
} as const;

const HOUR = 3600;
const DAY = 86_400;
/** The furthest the scope sees: anything later sits on the rim. */
export const SCOPE_REACH = 30 * DAY;
/** How quickly distance stops growing with time: half an hour is the unit. */
const SOFT = HOUR / 2;

/** How far out a moment `seconds` from now sits: `near` for now, `rim` for thirty days and beyond. */
export function scopeRadius(seconds: number): number {
  const t = Math.min(SCOPE_REACH, Math.max(0, seconds));
  const f = Math.log1p(t / SOFT) / Math.log1p(SCOPE_REACH / SOFT);
  return Math.round((SCOPE.near + (SCOPE.rim - SCOPE.near) * f) * 10) / 10;
}

/** The range rings, each named by the time it stands for. */
export const SCOPE_RINGS: readonly { label: string; r: number }[] = [
  { label: "1h", r: scopeRadius(HOUR) },
  { label: "6h", r: scopeRadius(6 * HOUR) },
  { label: "1d", r: scopeRadius(DAY) },
  { label: "7d", r: scopeRadius(7 * DAY) },
  { label: "30d", r: scopeRadius(SCOPE_REACH) },
];

export interface ScopeBlip {
  key: string;
  x: number;
  y: number;
  /** Its bearing as a part of a turn, 0 at the top, clockwise: when the beam passes it. */
  turn: number;
  kind: OrreryEventKind;
  ready: boolean;
  /** How many things this blip stands for: what is ready is gathered into one a character. */
  count: number;
  label: string;
  at: number;
  href: string;
}

export interface ScopeSpoke {
  id: string;
  name: string;
  /** The name's first word, for the rim. */
  short: string;
  turn: number;
  /** The spoke's end on the rim, and where its name stands outside it. */
  x: number;
  y: number;
  labelX: number;
  labelY: number;
  anchor: "start" | "end";
  ready: number;
  /** The soonest thing still to come, if any. */
  next: number | null;
  href: string;
  blips: ScopeBlip[];
}

export interface Scope {
  spokes: ScopeSpoke[];
  /** Everything ready, across the roster. */
  ready: number;
  /** Everything still on its way. */
  coming: number;
  /** The daily reset's ring, when it is known. */
  reset: { r: number; at: number } | null;
}

const point = (turn: number, r: number) => {
  const a = turn * 2 * Math.PI;
  return { x: Math.round((SCOPE.cx + r * Math.sin(a)) * 10) / 10, y: Math.round((SCOPE.cy - r * Math.cos(a)) * 10) / 10 };
};
/** Blips that would land on each other along one spoke step aside: 0, then one side, then the other. */
const LANES = [0, 1, -1, 2, -2, 3, -3];
const LANE_TURN = 2.6 / 360;
const CROWD = 9;

export function layScope(
  sky: { now: number; ready: readonly OrreryEvent[]; upcoming: readonly OrreryEvent[] },
  members: readonly { id: string; name: string }[],
  hrefFor: (characterId: string) => string,
): Scope {
  const n = Math.max(1, members.length);
  const reset = sky.upcoming.find((e) => e.kind === "reset");
  let ready = 0;
  let coming = 0;
  const spokes = members.map((m, i): ScopeSpoke => {
    const turn = (i + 0.5) / n;
    const mine = (e: OrreryEvent) => e.characterId === m.id;
    const here = sky.ready.filter(mine);
    const soon = sky.upcoming.filter(mine).sort((a, b) => a.at - b.at);
    ready += here.length;
    coming += soon.length;
    const blips: ScopeBlip[] = [];
    if (here.length > 0) {
      const p = point(turn, SCOPE.ready);
      const first = here[0];
      blips.push({
        key: `${m.id}:ready`,
        ...p,
        turn,
        kind: first.kind,
        ready: true,
        count: here.length,
        label: here.length === 1 ? first.label : `${here.length} ready: ${here.slice(0, 3).map((e) => e.label).join("; ")}${here.length > 3 ? "…" : ""}`,
        at: first.at,
        href: first.href || hrefFor(m.id),
      });
    }
    let lastR = -Infinity;
    let lane = 0;
    soon.forEach((e, k) => {
      const r = scopeRadius(e.at - sky.now);
      lane = r - lastR < CROWD ? Math.min(LANES.length - 1, lane + 1) : 0;
      if (lane === 0) lastR = r;
      const t = turn + LANES[lane] * LANE_TURN * (SCOPE.rim / Math.max(r, SCOPE.near));
      blips.push({ key: `${m.id}:${e.kind}:${e.at}:${k}`, ...point(t, r), turn: ((t % 1) + 1) % 1, kind: e.kind, ready: false, count: 1, label: e.label, at: e.at, href: e.href || hrefFor(m.id) });
    });
    const end = point(turn, SCOPE.rim);
    const out = point(turn, SCOPE.rim + 16);
    return {
      id: m.id,
      name: m.name,
      short: m.name.split(/[\s-]/)[0] || m.name,
      turn,
      ...end,
      labelX: out.x,
      labelY: out.y,
      anchor: turn < 0.5 ? "start" : "end",
      ready: here.length,
      next: soon[0]?.at ?? null,
      href: hrefFor(m.id),
      blips,
    };
  });
  return { spokes, ready, coming, reset: reset ? { r: scopeRadius(reset.at - sky.now), at: reset.at } : null };
}
