/**
 * Skyshards: which a character has absorbed, zone by zone, and the skill
 * points they make.
 *
 * Sources.
 *
 * | Fact | Where it comes from |
 * | --- | --- |
 * | Every zone that has skyshards, and each skyshard's hint | Snapshot 0.9.56+: `GetNumSkyshardsInZone`, `GetZoneSkyshardId`, `GetSkyshardHint`, as the world map reads them (ESOUI `worldmap.lua`), filed under the zone's story zone (`GetZoneStoryZoneIdForZoneId`) |
 * | Absorbed, or only seen | Snapshot 0.9.56+: `GetSkyshardDiscoveryStatus`, each character's own |
 * | Skyshards to a skill point | `NUM_PARTIAL_SKILL_POINTS_FOR_FULL` from the save (`rules.ts`) |
 * | Pieces held toward the next point | `GetNumSkyShards`, the game's own count |
 *
 * Not encoded: where a skyshard is (the hint is the game's only words for
 * it), and skill points from quests, dungeons and ranks, which the game
 * does not list for an addon.
 *
 * A character with no list in its save is "not read", never "none".
 */

export interface SkyshardZoneFact {
  zoneId: number;
  zone?: string | null;
  shards: { id: number; hint?: string | null }[];
}

export type ShardState = "absorbed" | "seen" | "missing";

export interface ShardReading {
  id: number;
  /** The game's hint, e.g. "On a ledge above the lumber mill." */
  hint: string | null;
  state: ShardState;
}

export interface SkyshardZoneReading {
  zoneId: number;
  name: string;
  absorbed: number;
  total: number;
  /** What is left first (seen before never seen), then what is done; the game's order inside each. */
  shards: ShardReading[];
}

export interface SkyshardReading {
  /** False when this character's save has no skyshard list (before 0.9.56). */
  known: boolean;
  zones: SkyshardZoneReading[];
  absorbed: number;
  total: number;
  zonesComplete: number;
  /** Skill points the absorbed skyshards have made, and what all of them would make. */
  points: number;
  pointsTotal: number;
  /** How many more to the next skill point; 0 when there are none left to find. */
  toNextPoint: number;
}

const ORDER: Record<ShardState, number> = { seen: 0, missing: 1, absorbed: 2 };

export function readSkyshards(
  index: readonly SkyshardZoneFact[] | null | undefined,
  character: { skyshardsAcquired?: readonly number[] | null; skyshardsSeen?: readonly number[] | null; skyshards?: number | null },
  perPoint: number,
): SkyshardReading {
  const known = Array.isArray(character.skyshardsAcquired);
  const absorbedIds = new Set(character.skyshardsAcquired ?? []);
  const seenIds = new Set(character.skyshardsSeen ?? []);
  const zones = (index ?? [])
    .filter((z) => z.shards.length > 0)
    .map((z) => {
      const shards = z.shards
        .map((s, i) => ({ i, id: s.id, hint: s.hint?.trim() || null, state: (absorbedIds.has(s.id) ? "absorbed" : seenIds.has(s.id) ? "seen" : "missing") as ShardState }))
        .sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.i - b.i)
        .map(({ id, hint, state }) => ({ id, hint, state }));
      return { zoneId: z.zoneId, name: z.zone?.trim() || `Zone ${z.zoneId}`, absorbed: shards.filter((s) => s.state === "absorbed").length, total: shards.length, shards };
    })
    // What still needs doing leads: the zones closest to done first, complete ones last.
    .sort((a, b) => Number(a.absorbed >= a.total) - Number(b.absorbed >= b.total) || a.total - a.absorbed - (b.total - b.absorbed) || a.name.localeCompare(b.name));
  const absorbed = zones.reduce((n, z) => n + z.absorbed, 0);
  const total = zones.reduce((n, z) => n + z.total, 0);
  const per = perPoint > 0 ? perPoint : 1;
  // The game's own count of pieces held wins over the remainder: it is what the next point is counted from.
  const held = typeof character.skyshards === "number" ? character.skyshards % per : absorbed % per;
  return {
    known,
    zones,
    absorbed,
    total,
    zonesComplete: zones.filter((z) => z.absorbed >= z.total).length,
    points: Math.floor(absorbed / per),
    pointsTotal: Math.floor(total / per),
    toNextPoint: absorbed >= total ? 0 : per - held,
  };
}

/** The filters a list of zones offers. */
export const SKYSHARD_ZONE_FILTERS = [
  { id: "left", label: "Skyshards left" },
  { id: "seen", label: "Seen, not taken", title: "A skyshard this character has found but not absorbed" },
  { id: "done", label: "Complete" },
];

export function skyshardZoneTags(zone: SkyshardZoneReading): string[] {
  const tags = [zone.absorbed >= zone.total ? "done" : "left"];
  if (zone.shards.some((s) => s.state === "seen")) tags.push("seen");
  return tags;
}
