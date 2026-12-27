/**
 * Every character's skills done, line by line, for the pages that show the
 * whole roster (the Skill lines grid). Read from the saves alone, so it is
 * kept until an import.
 */
import { rememberData } from "../db";
import { getCharactersFull } from "../db/queries";
import { normalizeLineName } from "../goals/progress";
import { saveLineDone, type LineDone } from "../skills/done";

const key = (lineName: string) => normalizeLineName(lineName).toLowerCase();

function byCharacter(): Map<string, Map<string, LineDone>> {
  return rememberData("skills:doneByLine", () => {
    const out = new Map<string, Map<string, LineDone>>();
    for (const c of getCharactersFull()) {
      const lines = new Map<string, LineDone>();
      for (const line of c.skillLines) lines.set(key(line.name), saveLineDone(line.abilities));
      out.set(c.id, lines);
    }
    return out;
  });
}

/** For a character and a line's name: its skills done, where a save has that line. */
export function skillsDoneLookup(): (characterId: string, lineName: string) => LineDone | undefined {
  const all = byCharacter();
  return (characterId, lineName) => all.get(characterId)?.get(key(lineName));
}
