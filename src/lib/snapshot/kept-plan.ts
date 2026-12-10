/**
 * Which copies of the save Nirnside keeps, and why. Pure: the files are
 * handled in kept.ts.
 *
 * The game keeps one save file and no earlier copy of it, and the addon
 * keeps every character's last reading inside that one file. Two things
 * can take it away:
 *
 * - the game stops while writing, and the file is cut short
 *   (whole-file.ts). Neither Nirnside nor the game can read it;
 * - the game then starts the addon from nothing, and the next save
 *   describes the character who logged in and lists every other one with
 *   no reading at all (the addon's roster stubs).
 *
 * So Nirnside keeps a copy of the last save it could read ("latest"), and
 * when a save comes in that no longer describes characters the copy does,
 * the copy is set aside as "fuller" instead of being replaced. A character
 * deleted in game is not that: it leaves the roster, where a character
 * whose reading was lost stays on it with nothing.
 */
import { sameAccount, type AccountKey } from "./same-account";

export interface KeptSave extends AccountKey {
  /** File name inside the kept-saves folder. */
  file: string;
  /** sha256 of the save as the game wrote it (not of the packed copy). */
  hash: string;
  bytes: number;
  /** When the save says it was taken (unix seconds). */
  lastSnapshot: number | null;
  /** When Nirnside kept it (ms). */
  keptAt: number;
  /** Ids of the characters it holds a reading for. */
  described: string[];
  /** Whether the save carries the account's recipe and motif books (Snapshot 0.9.67+). */
  books?: boolean;
}

export interface KeptSaves {
  latest?: KeptSave;
  fuller?: KeptSave;
}

export interface IncomingSave extends AccountKey {
  /** Every character on the save's roster; `saved` is whether it carries a reading. */
  characters: { id: string; saved: boolean }[];
}

/** The characters a save holds a reading for. */
export function describedIds(save: IncomingSave): string[] {
  return save.characters.filter((c) => c.saved).map((c) => c.id);
}

/** Characters a kept copy describes that the incoming save still lists, but with no reading. */
export function lostCharacters(kept: Pick<KeptSave, "described">, incoming: IncomingSave): string[] {
  const empty = new Set(incoming.characters.filter((c) => !c.saved).map((c) => c.id));
  return kept.described.filter((id) => empty.has(id));
}

export interface KeepPlan {
  /** Set the current "latest" aside as "fuller" before the new copy replaces it. */
  setAside: boolean;
  /** Drop the "fuller" copy: another account's, or one the save has caught up with. */
  dropFuller: boolean;
}

/** What to do with the kept copies when `incoming` has just been read whole. */
export function planKeep(kept: KeptSaves, incoming: IncomingSave): KeepPlan {
  const ours = (k: KeptSave | undefined): k is KeptSave => !!k && sameAccount(k, incoming);
  if (kept.fuller) {
    // One is already set aside: keep it for as long as the save still lacks someone it describes.
    return { setAside: false, dropFuller: !ours(kept.fuller) || lostCharacters(kept.fuller, incoming).length === 0 };
  }
  return { setAside: ours(kept.latest) && lostCharacters(kept.latest, incoming).length > 0, dropFuller: false };
}

/** A file on disk is left alone while it may still be being written. */
export const SETTLED_MS = 120_000;

export type RestoreRefusal = "no-copy" | "no-file" | "not-needed" | "still-written" | "other-account";

/**
 * Whether a kept copy may be put back over the save file. Only when the
 * file on disk is the worse of the two (it could not be read, or it has
 * lost characters the copy describes), and only once it has lain still.
 */
export function mayRestore(input: {
  which: "latest" | "fuller";
  kept: KeptSaves;
  /** The save file on disk: when it last changed (ms), and whether the last read of it failed. */
  file: { mtimeMs: number; unread: boolean } | null;
  held: AccountKey | null;
  now: number;
}): RestoreRefusal | null {
  const copy = input.kept[input.which];
  if (!copy) return "no-copy";
  if (!input.file) return "no-file";
  if (!sameAccount(input.held, copy)) return "other-account";
  if (input.which === "latest" && !input.file.unread) return "not-needed";
  if (input.now - input.file.mtimeMs < SETTLED_MS) return "still-written";
  return null;
}

export const REFUSAL_WORDS: Record<RestoreRefusal, string> = {
  "no-copy": "Nirnside holds no copy to put back.",
  "no-file": "The save file was not found on this computer.",
  "not-needed": "The save file on disk can be read; there is nothing to put back.",
  "still-written": "The save file changed in the last two minutes. Close the game, wait a moment and try again.",
  "other-account": "The copy belongs to another account.",
};
