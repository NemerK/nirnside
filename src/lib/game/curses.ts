/**
 * A character's curses: vampirism and lycanthropy.
 *
 * Each is a World skill line of its own ("Vampire", "Werewolf") that the
 * game shows only while the curse is on. A cure (a Priest of Arkay), or an
 * Armory build without the curse, takes the line out of the Skills window;
 * the line's rank, its progress and each skill's own rank are kept, and
 * come back as they were when the character is cursed again.
 *
 * Sources:
 * - UESP, Online:Vampire ("Any experience you previously gathered will
 *   remain allowing you to become a vampire again at a later point without
 *   any progression lost if you choose to cure yourself") and the official
 *   forums on the Armory ("when you swap back to a build that has it, you
 *   will get it back without wiping your progress in the skill line").
 * - The game's interface code (esoui, API 101051): `GetSkillLineInfo` gives
 *   name, rank, *available*, id, advised, unlock text, active, discovered.
 *   The addon saves a line while it is available, so a curse line in a save
 *   means the curse was on at that save. Since Snapshot 0.9.73 it also saves
 *   a curse line that is not available where the game still says it was
 *   discovered, marked `cured`. Whether the game says so for a cured
 *   character has not been seen: until a save shows it, what a cured
 *   character shows comes from what Nirnside kept.
 *
 * So Nirnside keeps the last reading of each curse line it has seen
 * (owner, December 2026: once unlocked, a curse stays shown, with its level
 * and skills, and says "active" while it is on). What is kept is a record
 * of a past save and is shown as such, with its date; it is never the
 * game's state (principle 7 in spirit: a memory is not the state).
 *
 * The addon's own `isVampire` and `isWerewolf` were never true before
 * Snapshot 0.9.73 (it read the line's id where it meant "available"), so
 * the flags are set here from the lines, which were always right.
 *
 * A vampire's stage (1 to 4) is not a thing the game's API answers: there
 * is no `GetVampireStage` (addon authors asked ZOS for one on the ESOUI
 * forum in 2020, "New API functions IsVampire() / GetVampireStage()", and
 * work it out themselves). The addon asked for it all the same, so every
 * save says stage 0. What the game does show is the stage as an effect on
 * the character, "Vampire Stage 2", and a save carries a character's
 * effects with their ability ids (`buffs`). So the stage is read from
 * there (`vampireStageOf`):
 * - 135397 is stage 1 and 135399 stage 2: seen in the owner's own saves,
 *   with the game's names beside them;
 * - 135400 is stage 3 and 135402 stage 4: from the same forum thread (the
 *   author of the Reminderz addon gives all four), not yet seen in a save.
 * It is the stage at the save and nothing later: a save with none of the
 * four says nothing, and nothing is guessed.
 *
 * Pure: lines and kept records in, standings out. The keeping is in
 * `db/curses.ts`.
 */
export const CURSES = [
  { id: "vampire", line: "Vampire", name: "Vampire" },
  { id: "werewolf", line: "Werewolf", name: "Werewolf" },
] as const;

export type CurseId = (typeof CURSES)[number]["id"];

interface Line {
  name: string;
  /** The game says the line was discovered and is not available now (Snapshot 0.9.73+). */
  cured?: boolean | null;
}

/** Which curse a skill line is, if it is one. */
export function curseOfLine(name: string): CurseId | null {
  const key = name.trim().toLowerCase();
  return CURSES.find((c) => c.line.toLowerCase() === key)?.id ?? null;
}

/** Whether a save says the curse is on: its line is there, and not as a cured one. */
export function curseActive(lines: Line[], curse: CurseId): boolean {
  return lines.some((l) => curseOfLine(l.name) === curse && l.cured !== true);
}

export interface KeptCurse<L extends Line> {
  curse: CurseId;
  /** The line as the save had it: rank, progress and every skill. */
  line: L;
  /** When that save was made (seconds), where known. */
  seenAt: number | null;
}

/** What a save gives to keep: every curse line it carries, on or cured. */
export function cursesToKeep<L extends Line>(lines: L[], seenAt: number | null): KeptCurse<L>[] {
  const out: KeptCurse<L>[] = [];
  for (const def of CURSES) {
    const line = lines.find((l) => curseOfLine(l.name) === def.id);
    if (line) out.push({ curse: def.id, line, seenAt });
  }
  return out;
}

export interface CurseStanding<L extends Line> {
  curse: CurseId;
  name: string;
  line: L;
  /** On as of the last save. */
  active: boolean;
  /** `save`: the last save carries the line. `kept`: it does not, and this is the last reading Nirnside kept. */
  from: "save" | "kept";
  /** The time of the reading (seconds). */
  asOf: number | null;
}

/**
 * Every curse the character has been seen with: from the last save where it
 * carries the line, else from what was kept. A curse never seen is left out.
 */
export function readCurses<L extends Line>(lines: L[], kept: KeptCurse<L>[], lastSeen: number | null): CurseStanding<L>[] {
  const out: CurseStanding<L>[] = [];
  for (const def of CURSES) {
    const now = lines.find((l) => curseOfLine(l.name) === def.id);
    if (now) {
      out.push({ curse: def.id, name: def.name, line: now, active: now.cured !== true, from: "save", asOf: lastSeen });
      continue;
    }
    const before = kept.find((k) => k.curse === def.id);
    if (before) out.push({ curse: def.id, name: def.name, line: before.line, active: false, from: "kept", asOf: before.seenAt });
  }
  return out;
}

/** The character's lines with the kept curse lines put back where the save has none. */
export function linesWithKeptCurses<L extends Line>(lines: L[], standings: CurseStanding<L>[]): L[] {
  return [...lines, ...standings.filter((s) => s.from === "kept").map((s) => s.line)];
}

/** The effect the game puts on a vampire for each stage, by ability id (see the header for where each is from). */
export const VAMPIRE_STAGE_BUFFS: Readonly<Record<number, 1 | 2 | 3 | 4>> = { 135397: 1, 135399: 2, 135400: 3, 135402: 4 };

/** A vampire's stage as the save's effects show it; 0 where they show none (the save does not say). */
export function vampireStageOf(buffs: readonly { abilityId?: number | null }[] | null | undefined): number {
  for (const b of buffs ?? []) {
    const stage = b.abilityId == null ? undefined : VAMPIRE_STAGE_BUFFS[b.abilityId];
    if (stage) return stage;
  }
  return 0;
}

/** How a vampire is named on a page: with the stage where a save says it, and without one where none does. Never "stage 0". */
export function vampireWords(stage: number | null | undefined): string {
  return stage && stage > 0 ? `Vampire, stage ${stage}` : "Vampire";
}

/**
 * A character with its two flags set from its lines, and a vampire's stage
 * from its effects (see the header). A character who is no vampire has no
 * stage, whatever effect a save may carry.
 */
export function withCurseFlags<
  C extends { skillLines: Line[]; vampire: { isVampire: boolean; stage?: number }; werewolf: { isWerewolf: boolean }; buffs?: readonly { abilityId?: number | null }[] | null },
>(c: C): C {
  const isVampire = curseActive(c.skillLines, "vampire");
  return {
    ...c,
    vampire: { ...c.vampire, isVampire, stage: isVampire ? vampireStageOf(c.buffs) || (c.vampire.stage ?? 0) : 0 },
    werewolf: { ...c.werewolf, isWerewolf: curseActive(c.skillLines, "werewolf") },
  };
}
