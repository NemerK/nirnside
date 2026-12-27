/**
 * Loads the Craft page (Atlas's Knowledge) for every look: a row of four
 * tallies for each character, and the full lists of the one that is open.
 */
import { rememberData } from "../db";
import { getCharactersFull } from "../db/queries";
import { characterHasKnowledgeScan, presentRecipeLists, presentResearch } from "../knowledge/present";
import { knowledgeRow, type KnowledgeCharacterView, type KnowledgeRow } from "../knowledge/view";
import type { Character } from "../snapshot/schema";

/** Everything the Craft detail shows of one character. The one place that view is made. */
export function knowledgeView(c: Character): KnowledgeCharacterView {
  return {
    id: c.id,
    name: c.name,
    className: c.class,
    scanned: characterHasKnowledgeScan(c),
    research: presentResearch(c.research),
    motifs: c.motifs ?? [],
    recipes: presentRecipeLists(c.recipeLists, "provisioning").lists,
    plans: presentRecipeLists(c.recipeLists, "furnishing").lists,
    craftLevels: c.craftLevels ?? null,
    scribingCount: c.scribingScripts.length,
  };
}

/** Each character's row, by id. Read from the saves alone, so it is kept until an import. */
function rowsById(): Map<string, KnowledgeRow> {
  return rememberData("knowledge:rows", () => new Map(getCharactersFull().map((c) => [c.id, knowledgeRow(knowledgeView(c))])));
}

/** The rows for these characters, in their order. */
export function knowledgeRows(characters: Character[]): KnowledgeRow[] {
  const rows = rowsById();
  return characters.map((c) => rows.get(c.id) ?? knowledgeRow(knowledgeView(c)));
}
