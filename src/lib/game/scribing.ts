/**
 * Who can scribe what.
 *
 * Scribing is each character's own: a character buys their own grimoires
 * and learns their own scripts. Sources:
 *
 *   - the game's API answers for the character logged in: Nirnside Snapshot
 *     reads `IsCraftedAbilityUnlocked` for every grimoire and
 *     `IsCraftedAbilityScriptUnlocked` for every script a grimoire lists,
 *     at that character's save (ESOUI API documentation);
 *   - a real save agrees: on one account of twenty characters, each knows
 *     38 to 66 scripts and 67 between them, and owns from one to all twelve
 *     grimoires (December 2026);
 *   - ESO forums, "Are scribing items per character or across account?":
 *     both are learned per character (community, not ZOS).
 *
 * So "known" is never the account's. A script is known by named characters,
 * and a combination can be scribed only by a character who owns the
 * grimoire and knows all three of its scripts. Three characters who each
 * know one script cannot scribe it between them.
 *
 * Names are the game's display names, matched without case: the save
 * carries names, not ids, for scripts and grimoires.
 */

/** One character's scribing, as their last save had it. */
export interface Scribe {
  id: string;
  name: string;
  className: string;
  /** Scripts this character has learned, by name. */
  scripts: string[];
  /** Grimoires this character has bought, by name. */
  grimoires: string[];
}

export interface ScribeIndex {
  scribes: Scribe[];
  /** Does this character know the script? */
  knows: (scribe: Scribe, script: string) => boolean;
  /** Does this character own the grimoire? */
  owns: (scribe: Scribe, grimoire: string) => boolean;
  /** The characters who know a script, in the roster's order. */
  whoKnows: (script: string) => Scribe[];
  /** The characters who own a grimoire. */
  whoOwns: (grimoire: string) => Scribe[];
  /**
   * The characters who can scribe a combination: they own the grimoire and
   * know every script given. Fewer than three scripts asks "who could use
   * all of these on it".
   */
  whoCanScribe: (grimoire: string, scripts: string[]) => Scribe[];
}

const key = (name: string) => name.trim().toLowerCase();

/**
 * Read a roster's scribing once. `only` narrows every answer to one
 * character (the one the player picked); with nothing picked the answers
 * are about everyone, each character still judged by themselves.
 */
export function scribeIndex(all: Scribe[], only?: string | null): ScribeIndex {
  const scribes = only ? all.filter((s) => s.id === only) : all;
  const scripts = new Map(scribes.map((s) => [s.id, new Set(s.scripts.map(key))]));
  const grimoires = new Map(scribes.map((s) => [s.id, new Set(s.grimoires.map(key))]));
  const knows = (s: Scribe, script: string) => scripts.get(s.id)?.has(key(script)) ?? false;
  const owns = (s: Scribe, grimoire: string) => grimoires.get(s.id)?.has(key(grimoire)) ?? false;
  return {
    scribes,
    knows,
    owns,
    whoKnows: (script) => scribes.filter((s) => knows(s, script)),
    whoOwns: (grimoire) => scribes.filter((s) => owns(s, grimoire)),
    whoCanScribe: (grimoire, wanted) => scribes.filter((s) => owns(s, grimoire) && wanted.every((w) => knows(s, w))),
  };
}

/** One character against one script or grimoire. */
export interface ScribeStanding {
  scribe: Scribe;
  has: boolean;
}

/**
 * Every character against one thing, for the window that opens on a script
 * or a grimoire: who has it and who does not. Those without it come first,
 * since they are the ones with something left to do; inside each group the
 * roster's order is kept.
 */
export function standings(scribes: Scribe[], has: (scribe: Scribe) => boolean): ScribeStanding[] {
  const all = scribes.map((scribe) => ({ scribe, has: has(scribe) }));
  return [...all.filter((s) => !s.has), ...all.filter((s) => s.has)];
}

/** How many scripts of a list at least one character knows. */
export function knownBySomeone(index: ScribeIndex, scripts: string[]): number {
  return scripts.filter((n) => index.whoKnows(n).length > 0).length;
}

/** "Faris, Roland and 3 more", for a tooltip that names who. */
export function nameList(scribes: Pick<Scribe, "name">[], most = 6): string {
  const names = scribes.map((s) => s.name);
  if (names.length <= most) return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `${names.slice(0, most).join(", ")} and ${names.length - most} more`;
}
