import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { UNSORTED, outfitFacets, readOutfitBook } from "./outfits";

describe("outfitFacets", () => {
  it("reads weight and slot from the piece name", () => {
    assert.deepEqual(outfitFacets({ name: "Dwemer Helmet" }), { kind: "armor", weight: "medium", slot: "head" });
    assert.deepEqual(outfitFacets({ name: "Dwemer Helm" }), { kind: "armor", weight: "heavy", slot: "head" });
    assert.deepEqual(outfitFacets({ name: "High Elf Epaulets" }), { kind: "armor", weight: "light", slot: "shoulders" });
    assert.deepEqual(outfitFacets({ name: "Orc Arm Cops" }), { kind: "armor", weight: "medium", slot: "shoulders" });
    assert.deepEqual(outfitFacets({ name: "Nord Sabatons" }), { kind: "armor", weight: "heavy", slot: "feet" });
  });

  it("files weight-less pieces under Special", () => {
    assert.deepEqual(outfitFacets({ name: "Jester's Mask" }), { kind: "armor", weight: "special", slot: "head" });
  });

  it("tells weapons apart", () => {
    assert.deepEqual(outfitFacets({ name: "Nord Battle Axe" }), { kind: "weapon", weapon: "battleaxe" });
    assert.deepEqual(outfitFacets({ name: "Nord Axe" }), { kind: "weapon", weapon: "axe" });
    assert.deepEqual(outfitFacets({ name: "Dwemer Inferno Staff" }), { kind: "weapon", weapon: "destruction" });
    assert.deepEqual(outfitFacets({ name: "Dwemer Restoration Staff" }), { kind: "weapon", weapon: "restoration" });
    assert.deepEqual(outfitFacets({ name: "Something" }, "Weapons"), { kind: "weapon", weapon: null });
  });

  it("prefers what the addon reported", () => {
    assert.deepEqual(outfitFacets({ name: "Odd Name", weight: "heavy", slot: "chest" }), {
      kind: "armor",
      weight: "heavy",
      slot: "chest",
    });
    assert.deepEqual(outfitFacets({ name: "Odd Name", slot: "weapon-bow" }), { kind: "weapon", weapon: "bow" });
  });
});

describe("readOutfitBook", () => {
  const style = (collectibleId: number, name: string, more: Record<string, unknown> = {}) => ({ collectibleId, name, unlocked: false, ...more });

  it("files styles as the game's window does: kind, slot, then the game's headings in its order", () => {
    const book = readOutfitBook([
      { name: "Legs", parent: "Armor Styles", groups: [{ name: "x", styles: [style(1, "Breton Greaves 1", { gearType: "Heavy", gearTypeOrder: 3 })] }] },
      {
        name: "Head",
        parent: "Armor Styles",
        groups: [
          {
            name: "x",
            styles: [
              style(2, "Ilambris Mask", { gearType: "Undaunted", gearTypeOrder: 4 }),
              style(3, "Breton Helm 1", { gearType: "Heavy", gearTypeOrder: 3 }),
              style(4, "Breton Hat 1", { gearType: "Light", gearTypeOrder: 1, unlocked: true }),
              style(5, "Arena Gladiator Helm", { gearType: "Signature", gearTypeOrder: 6 }),
            ],
          },
        ],
      },
      { name: "Bow", parent: "Weapon Styles", groups: [{ name: "x", styles: [style(6, "Breton Bow 1", { gearType: "Bow", gearTypeOrder: 5 })] }] },
    ]);
    assert.deepEqual(book.kinds.map((k) => [k.name, k.slots.map((s) => s.name)]), [["Armor Styles", ["Head", "Legs"]], ["Weapon Styles", ["Bow"]]]);
    assert.deepEqual(book.kinds[0].slots[0].sections.map((s) => [s.name, s.unlocked, s.total]), [["Light", 1, 1], ["Heavy", 0, 1], ["Undaunted", 0, 1], ["Signature", 0, 1]]);
    assert.deepEqual([book.unlocked, book.total, book.exact], [1, 6, true]);
  });

  it("inside a heading: unlocked first, then item style, then the game's sort order, then name", () => {
    const book = readOutfitBook([
      {
        name: "Chest",
        parent: "Armor Styles",
        groups: [
          {
            name: "x",
            styles: [
              style(1, "Orc Cuirass", { gearType: "Heavy", gearTypeOrder: 3, itemStyle: "Orc" }),
              style(2, "Breton Cuirass 2", { gearType: "Heavy", gearTypeOrder: 3, itemStyle: "Breton", sortOrder: 2 }),
              style(3, "Breton Cuirass 1", { gearType: "Heavy", gearTypeOrder: 3, itemStyle: "Breton", sortOrder: 1 }),
              style(4, "Nord Cuirass", { gearType: "Heavy", gearTypeOrder: 3, itemStyle: "Nord", unlocked: true }),
            ],
          },
        ],
      },
    ]);
    assert.deepEqual(book.kinds[0].slots[0].sections[0].styles.map((s) => s.name), ["Nord Cuirass", "Breton Cuirass 1", "Breton Cuirass 2", "Orc Cuirass"]);
  });

  it("a save before 0.9.55 is filed by what it did save, and the rest waits unsorted", () => {
    const book = readOutfitBook([
      {
        name: "Head",
        groups: [
          {
            name: "x",
            styles: [
              style(1, "Breton Helm 3", { weight: "heavy", slot: "head" }),
              style(2, "Ilambris Mask", { slot: "head" }),
              style(3, "Arena Gladiator Helm", { weight: "special", slot: "head" }),
            ],
          },
        ],
      },
      { name: "One-Handed", groups: [{ name: "x", styles: [style(4, "Breton Axe 1", { slot: "weapon" }), style(5, "Breton Mace 1", { slot: "weapon" })] }] },
    ]);
    assert.equal(book.exact, false);
    assert.deepEqual(book.kinds.map((k) => k.name), ["Armor Styles", "Weapon Styles"]);
    assert.deepEqual(book.kinds[0].slots[0].sections.map((s) => s.name), ["Heavy", "Signature", UNSORTED]);
    assert.deepEqual(book.kinds[1].slots[0].sections.map((s) => s.name), ["Axe", "Hammer"]);
  });
});
