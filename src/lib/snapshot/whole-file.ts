/**
 * Whether a SavedVariables file reached its end.
 *
 * The game writes a save as Lua tables, so a whole file ends with the brace
 * that closes its last table. If the game stops while it is still writing
 * (it is closed, or it crashes), the file on disk simply stops partway: a
 * real one from December 2026 ended after 25 of some 86 MB, in the middle of
 * a character, and reads as "Unterminated table". Nothing in such a file can
 * be trusted to be the latest save, so Nirnside keeps the save it had and
 * says so (game/health.ts: "save-read").
 *
 * The game cannot read a cut file either: at the next login the addon starts
 * with nothing, and the next save holds only what the game shows that
 * character. See docs/notes.md.
 */
export function endsWhole(tail: string): boolean {
  return tail.trimEnd().endsWith("}");
}

/** How much of a file's end is enough to tell. */
export const TAIL_BYTES = 256;
