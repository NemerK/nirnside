/**
 * Metro's network: Nirnside drawn as a transit map.
 *
 * The look's whole idea (owner, 29 December 2026: "an entirely new weird
 * design that works in terms of user experience … go completely wild")
 * is that a companion app is a wayfinding problem, and nothing has solved
 * wayfinding better than a transit system. So every group of pages is a
 * **line** with its own colour, every page a **station** on it, and they
 * all meet at one interchange, Central (the first page). The roster's
 * characters are stops too: they follow the Roster on the Characters line.
 *
 * This lays the map out, as a schematic map is: every line leaves Central
 * on a diagonal, then runs level, and the stations of all lines stand in
 * the same columns. Pure, so it can be tested; `components/metro/` draws it.
 */

import type { PartState } from "../party/part-status";

export interface MetroStation {
  /** The page it opens. */
  href: string;
  label: string;
  /** A smaller stop: one of the roster's characters. */
  minor?: boolean;
}

export interface MetroLine {
  /** The line's colour, by name (metro.css `.metro-line-…`). */
  id: string;
  name: string;
  stations: MetroStation[];
}

export interface LaidStation extends MetroStation {
  x: number;
  y: number;
}

export interface LaidLine {
  id: string;
  name: string;
  /** Where the line turns level after leaving Central. */
  turn: number;
  /** The line's way from Central to its last station, as an SVG path. */
  d: string;
  y: number;
  stations: LaidStation[];
}

export interface LaidNetwork {
  width: number;
  height: number;
  hub: { x: number; y: number };
  lines: LaidLine[];
}

export const NETWORK_WIDTH = 1200;
/** Central stands in from the edge: each line's name is written before it, level with the line. */
const HUB_X = 136;
const TOP = 84;
const ROW = 70;
const FOOT = 40;
const STEP_MAX = 58;
const round = (n: number) => Math.round(n * 10) / 10;

export function layNetwork(lines: readonly MetroLine[]): LaidNetwork {
  const drawn = lines.filter((l) => l.stations.length > 0);
  const rows = Math.max(1, drawn.length);
  const height = TOP + (rows - 1) * ROW + FOOT;
  const hubY = TOP + ((rows - 1) * ROW) / 2;
  const reach = Math.max(0, ...drawn.map((_, i) => Math.abs(TOP + i * ROW - hubY)));
  // Every line is level by the first column, however far it had to come.
  const first = HUB_X + reach + 54;
  const longest = Math.max(1, ...drawn.map((l) => l.stations.length));
  const step = longest > 1 ? Math.min(STEP_MAX, (NETWORK_WIDTH - 46 - first) / (longest - 1)) : STEP_MAX;
  return {
    width: NETWORK_WIDTH,
    height,
    hub: { x: HUB_X, y: round(hubY) },
    lines: drawn.map((line, i) => {
      const y = TOP + i * ROW;
      const turn = HUB_X + Math.abs(y - hubY);
      const stations = line.stations.map((s, k) => ({ ...s, x: round(first + k * step), y }));
      const end = stations[stations.length - 1].x;
      return { id: line.id, name: line.name, y, turn: round(turn), stations, d: `M ${HUB_X} ${round(hubY)} L ${round(turn)} ${y} L ${end} ${y}` };
    }),
  };
}

/** Where a page stands on the network: its line, and the stations before and after it on that line. */
export function whereOn(lines: readonly MetroLine[], pathname: string): { line: MetroLine; station: MetroStation; before: MetroStation | null; after: MetroStation | null } | null {
  const clean = (pathname.split(/[?#]/)[0] || "").replace(/\/+$/, "");
  let best: { line: MetroLine; at: number } | null = null;
  let bestLength = -1;
  for (const line of lines) {
    line.stations.forEach((s, at) => {
      // The longest address that is this page's own or above it: a character's tab is at that character's stop.
      if ((clean === s.href || clean.startsWith(`${s.href}/`)) && s.href.length > bestLength) {
        best = { line, at };
        bestLength = s.href.length;
      }
    });
  }
  if (!best) return null;
  const { line, at } = best as { line: MetroLine; at: number };
  return { line, station: line.stations[at], before: line.stations[at - 1] ?? null, after: line.stations[at + 1] ?? null };
}

/** How a part stands (lib/party/part-status.ts), under the name a transit system gives it. */
export type Service = PartState;

/** What a line's board says of a part: in a transit system's words, with the plain fact after it. */
export const SERVICE_WORDS: Record<Service, string> = {
  good: "Good service",
  attention: "Needs you",
  unknown: "No reading",
};
