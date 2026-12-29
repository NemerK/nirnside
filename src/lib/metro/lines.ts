import { PARTY_NAV, navItemVisible } from "@/components/party/areas";
import { toMetroHref } from "./links";
import type { MetroLine } from "./network";

/** Each group of pages is a line. The id is its colour's name (metro.css `.metro-line-…`). */
const LINE_OF: Record<string, { id: string; name: string }> = {
  Account: { id: "account", name: "Account line" },
  Characters: { id: "characters", name: "Characters line" },
  Catalog: { id: "catalog", name: "Catalog line" },
  Planning: { id: "planning", name: "Planning line" },
  System: { id: "system", name: "System line" },
};

/** A character's stop on the Characters line. */
export const stopOf = (id: string) => `/metro/c/${encodeURIComponent(id)}`;

/**
 * The network: Party's navigation as lines and stations, at Metro's
 * addresses, with the roster's characters as stops after the Roster and
 * Craft. The first page is not on a line: it is Central, where they meet.
 */
export function metroLines(off: ReadonlySet<string>, members: readonly { id: string; name: string }[]): MetroLine[] {
  return PARTY_NAV.flatMap((group) => {
    const line = LINE_OF[group.label];
    if (!line) return [];
    const stations = group.items.filter((i) => navItemVisible(i, off as Set<string>)).map((i) => ({ href: toMetroHref(i.href), label: i.label }));
    if (line.id === "characters") stations.push(...members.map((m) => ({ href: stopOf(m.id), label: m.name.split(/[\s-]/)[0], minor: true })));
    return stations.length > 0 ? [{ ...line, stations }] : [];
  });
}
