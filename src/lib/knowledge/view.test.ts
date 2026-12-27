import { test } from "node:test";
import assert from "node:assert/strict";
import { knowledgeRow, knowledgeTallies, listTally, type KnowledgeCharacterView } from "./view";
import type { PresentedResearch } from "./present";
import type { RecipeList } from "../snapshot/schema";

const research = { known: 7, total: 9 } as PresentedResearch;
const list = (known: number, total: number) => ({ name: "x", kind: "provisioning", known, total, recipes: [] }) as unknown as RecipeList;

function view(over: Partial<KnowledgeCharacterView> = {}): KnowledgeCharacterView {
  return {
    id: "c1",
    name: "Faris",
    className: "Templar",
    scanned: true,
    research,
    motifs: [],
    recipes: [list(3, 10), list(2, 5)],
    plans: [list(1, 4)],
    scribingCount: 0,
    ...over,
  };
}

test("a character's four tallies are what its lists add up to", () => {
  assert.deepEqual(knowledgeTallies(view()), {
    research: { scanned: true, known: 7, total: 9 },
    motifs: { scanned: true, known: 0, total: 0 },
    recipes: { scanned: true, known: 5, total: 15 },
    plans: { scanned: true, known: 1, total: 4 },
  });
});

test("a character no save has scanned has no tallies, whatever its lists say", () => {
  const tallies = knowledgeTallies(view({ scanned: false }));
  for (const tally of Object.values(tallies)) assert.deepEqual(tally, { scanned: false, known: 0, total: 0 });
  assert.deepEqual(listTally(false, [list(3, 10)]), { scanned: false, known: 0, total: 0 });
});

test("a roster row carries the tallies and none of the lists", () => {
  const row = knowledgeRow(view());
  assert.deepEqual(Object.keys(row).sort(), ["className", "id", "name", "scanned", "tallies"]);
  assert.equal(row.tallies.recipes.known, 5);
});
