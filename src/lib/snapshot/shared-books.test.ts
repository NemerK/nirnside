import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { expandSharedBooks } from "./shared-books";

const fish = { name: "Fishy Stick", quality: 1, resultItemId: 33526, ingredients: [{ itemId: 33753, name: "Fish", quantity: 1, quality: 1 }] };
const roll = { name: "Sweetroll", quality: 2, resultItemId: 57151 };
const recipeBook = [
  { name: "Meat Dishes", kind: "provisioning", recipes: [fish] },
  { name: "Entremet", kind: "provisioning", recipes: [roll] },
];
const motifBook = [
  { name: "Dwemer Style", chapters: [{ name: "Crafting Motif 15: Dwemer Axes", bookId: 2857 }, { name: "Crafting Motif 15: Dwemer Belts", bookId: 2858 }] },
  { name: "Crafting Books", chapters: [{ name: "Crafting Motif 1: High Elf Style", bookId: 100 }] },
];

describe("recipes and motifs kept once for the account", () => {
  it("gives a character its lists back, marked with what it knows", () => {
    const account = {
      recipeBook,
      motifBook,
      characters: [{ id: "1", name: "Cook", recipesKnown: [33526], motifStyles: ["Dwemer Style"], motifsKnown: [2858] }],
    };
    expandSharedBooks(account);
    const c = account.characters[0] as Record<string, unknown>;
    assert.deepEqual(c.recipeLists, [
      { name: "Meat Dishes", kind: "provisioning", known: 1, total: 1, recipes: [{ name: "Fishy Stick", quality: 1, resultItemId: 33526, known: true, ingredients: fish.ingredients }] },
      { name: "Entremet", kind: "provisioning", known: 0, total: 1, recipes: [{ name: "Sweetroll", quality: 2, resultItemId: 57151, known: false }] },
    ]);
    // Only the styles this character's Lore Library lists, and not the collection another character found.
    assert.deepEqual(c.motifs, [
      {
        name: "Dwemer Style",
        known: 1,
        total: 2,
        chapters: [
          { name: "Crafting Motif 15: Dwemer Axes", bookId: 2857, known: false },
          { name: "Crafting Motif 15: Dwemer Belts", bookId: 2858, known: true },
        ],
      },
    ]);
    assert.deepEqual(Object.keys(c).sort(), ["id", "motifs", "name", "recipeLists"]);
    assert.equal("recipeBook" in account, false);
    assert.equal("motifBook" in account, false);
  });

  it("names ingredients only for a recipe the character knows, as the game does", () => {
    const account = { recipeBook, characters: [{ id: "2", recipesKnown: [] as number[] }] };
    expandSharedBooks(account);
    const lists = (account.characters[0] as Record<string, unknown>).recipeLists as { recipes: Record<string, unknown>[] }[];
    assert.equal("ingredients" in lists[0].recipes[0], false);
    assert.equal(lists[0].recipes[0].known, false);
  });

  it("leaves a character that still carries its own lists as it is", () => {
    const own = [{ name: "Meat Dishes", kind: "provisioning", known: 0, total: 1, recipes: [{ name: "Old Dish", known: false, resultItemId: 1 }] }];
    const motifs = [{ name: "Glass Style", known: 0, total: 1, chapters: [{ name: "Glass Axes", bookId: 9, known: false }] }];
    const account = { recipeBook, motifBook, characters: [{ id: "3", recipeLists: own, motifs }], archivedCharacters: [{ id: "4", recipesKnown: [57151] }] };
    expandSharedBooks(account);
    assert.deepEqual((account.characters[0] as Record<string, unknown>).recipeLists, own);
    assert.deepEqual((account.characters[0] as Record<string, unknown>).motifs, motifs);
    const archived = account.archivedCharacters[0] as unknown as { recipeLists: { known: number }[] };
    assert.deepEqual(archived.recipeLists.map((l) => l.known), [0, 1]);
  });

  it("does nothing to a save from before the books", () => {
    const account = { characters: [{ id: "5", recipeLists: [], motifs: [] }] };
    expandSharedBooks(account);
    assert.deepEqual(account, { characters: [{ id: "5", recipeLists: [], motifs: [] }] });
  });
});
