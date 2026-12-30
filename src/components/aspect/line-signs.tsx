import type { CSSProperties } from "react";
import { ASPECT_CLASS_WORDS, ASPECT_LIGHT, type AspectClass } from "@/lib/aspect/classes";
import { LINES, type LineKey } from "@/lib/aspect/lines";
import { LINE_SIGN } from "./one-data";

/** A line's sign: Nirnside's own drawing for it (one-data.ts), never the game's icon. */
export function LineSign({ line }: { line: LineKey }) {
  // Nirnside's own fixed drawing: nothing of the player's and nothing read from anywhere.
  return <svg viewBox="0 0 24 24" aria-hidden dangerouslySetInnerHTML={{ __html: LINE_SIGN[line] }} />;
}

/**
 * The three lines of a character who plays borrowed ones, named under
 * their name on the stage (aspect-stage.css, `.aspect-signs`): the leading
 * line first, each sign in the light of the class its line comes from.
 */
export function LineSigns({ lines, own }: { lines: readonly LineKey[]; own: AspectClass }) {
  return (
    <ul className="aspect-signs" aria-label="The class skill lines they play">
      {lines.map((k, n) => {
        const from = LINES[k].cls;
        return (
          <li key={k} style={{ "--i": n, "--c": ASPECT_LIGHT[from].a } as CSSProperties} title={from === own ? `${LINES[k].name}: one of their own` : `${LINES[k].name}: borrowed from the ${ASPECT_CLASS_WORDS[from]}`}>
            <i>
              <LineSign line={k} />
            </i>
            {LINES[k].name}
          </li>
        );
      })}
    </ul>
  );
}
