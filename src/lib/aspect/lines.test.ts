import { test } from "node:test";
import assert from "node:assert/strict";
import { equippedClassLines } from "../game/classes";
import { LINES, LINE_KEYS, PLACE, lineDesign, lineKey, linesShown, places } from "./lines";

test("the twenty-one class lines, three a class, each known by the game's name for it", () => {
  assert.equal(LINE_KEYS.length, 21);
  const perClass = new Map<string, number>();
  for (const k of LINE_KEYS) perClass.set(LINES[k].cls, (perClass.get(LINES[k].cls) ?? 0) + 1);
  assert.deepEqual([...perClass.values()], [3, 3, 3, 3, 3, 3, 3]);
  assert.equal(lineKey("Dawn's Wrath"), "dawn");
  assert.equal(lineKey("DAWN’S WRATH "), "dawn", "whatever the letter case or the kind of apostrophe");
  assert.equal(lineKey("Winter's Embrace"), "winter");
  assert.equal(lineKey("Two Handed"), null, "a line that is no class's");
  assert.equal(lineKey("Zorn der Morgenröte"), null, "a name in another language is not guessed at");
  assert.equal(lineKey(null), null);
  assert.deepEqual(Object.keys(PLACE).sort(), [...LINE_KEYS].sort());
});

test("each partner takes the place it would rather have; where both want the same, the stronger wish keeps it", () => {
  assert.deepEqual(places("dawn", "assassin"), { back: "dawn", cross: "assassin" });
  assert.deepEqual(places("assassin", "dawn"), { back: "dawn", cross: "assassin" });
  // Both would stand behind: Dark Magic wants it more than Earthen Heart.
  assert.deepEqual(places("earthen", "dark"), { back: "dark", cross: "earthen" });
  // Both would cross: Aedric Spear wants it more than Winter's Embrace.
  assert.deepEqual(places("winter", "aedric"), { back: "winter", cross: "aedric" });
  // Even: the first keeps it.
  assert.deepEqual(places("ardent", "storm"), { back: "storm", cross: "ardent" });
  assert.deepEqual(places("storm", "ardent"), { back: "ardent", cross: "storm" });
});

test("a character's three lines as a design: one of their own leads, and the role the player gave them picks between two", () => {
  const two = { own: ["Aedric Spear", "Restoring Light"], borrowed: ["Assassination"] };
  assert.deepEqual(lineDesign("templar", two, "dd"), { own: "templar", lead: "aedric", back: "restoring", cross: "assassin", lines: ["aedric", "restoring", "assassin"] });
  assert.equal(lineDesign("templar", two, "healer")?.lead, "restoring", "the line that serves a healer leads for one");
  assert.deepEqual(lineDesign("templar", two, "healer")?.lines, ["restoring", "aedric", "assassin"]);
  assert.equal(lineDesign("templar", two, "tank")?.lead, "aedric", "no line of theirs is a tank's: the first as the save lists them");
  assert.equal(lineDesign("templar", two, null)?.lead, "aedric", "no role: the first as the save lists them");
  // One of their own and two borrowed: that one leads whatever the role.
  const one = lineDesign("nb", { own: ["Shadow"], borrowed: ["Herald of the Tome", "Grave Lord"] }, "dd");
  assert.deepEqual(one, { own: "nb", lead: "shadow", back: "grave", cross: "herald", lines: ["shadow", "herald", "grave"] });
});

test("nothing is drawn that the save does not say, or the game does not allow", () => {
  const ok = { own: ["Aedric Spear", "Dawn's Wrath"], borrowed: ["Assassination"] };
  assert.ok(lineDesign("templar", ok, null));
  assert.equal(lineDesign(null, ok, null), null, "a class this look has no picture for");
  assert.equal(lineDesign("templar", undefined, null), null, "the save does not say");
  assert.equal(lineDesign("templar", { own: ["Aedric Spear", "Dawn's Wrath", "Restoring Light"], borrowed: [] }, null), null, "their own three: the class's picture");
  assert.equal(lineDesign("templar", { own: ["Aedric Spear", "Dawn's Wrath", "Restoring Light"], borrowed: ["Assassination"] }, null), null, "four lines: which was swapped out is not known");
  assert.equal(lineDesign("templar", { own: [], borrowed: ["Assassination", "Shadow", "Grave Lord"] }, null), null, "none of their own");
  assert.equal(lineDesign("templar", { own: ["Aedric Spear"], borrowed: ["Assassination", "Shadow"] }, null), null, "two from one other class");
  assert.equal(lineDesign("templar", { own: ["Aedric Spear", "Dawn's Wrath"], borrowed: ["Restoring Light"] }, null), null, "their own line called borrowed");
  assert.equal(lineDesign("dk", ok, null), null, "another class's lines called their own");
  assert.equal(lineDesign("templar", { own: ["Aedric Spear", "Dawn's Wrath"], borrowed: ["A New Line"] }, null), null, "a name not known here");
  assert.equal(lineDesign("templar", { own: ["Aedric Spear", "Aedric Spear"], borrowed: ["Assassination"] }, null), null, "a line twice");
});

test("a real save: an Arcanist playing Herald of the Tome and Curative Runeforms with the Warden's Animal Companions", () => {
  // As the owner's own save lists one of his characters (Snapshot 0.9.73): the swapped-out line, Soldier of Apocrypha, is not listed at all.
  const lines = [
    { name: "Herald of the Tome", category: "Class", active: true, ownClass: true },
    { name: "Curative Runeforms", category: "Class", active: true, ownClass: true },
    { name: "Animal Companions", category: "Class", subclassed: true, active: true },
    { name: "Two Handed", category: "Weapon" },
  ];
  const equipped = equippedClassLines(lines);
  assert.deepEqual(equipped, { own: ["Herald of the Tome", "Curative Runeforms"], borrowed: ["Animal Companions"] });
  assert.deepEqual(lineDesign("arc", equipped, "dd"), { own: "arc", lead: "herald", back: "curative", cross: "animal", lines: ["herald", "curative", "animal"] });
  assert.equal(lineDesign("arc", equipped, "healer")?.lead, "curative");
  // An older save has no flags: which own line a borrowed one replaced is not known, so nothing is drawn from it.
  assert.equal(equippedClassLines([{ name: "Herald of the Tome", category: "Class" }, { name: "Animal Companions", category: "Class", subclassed: true }]), null);
  // An own line the save shows swapped out is not one they play.
  assert.deepEqual(equippedClassLines([{ name: "Aedric Spear", active: true, ownClass: true }, { name: "Dawn's Wrath", active: false, ownClass: true }, { name: "Shadow", active: true, ownClass: false }]), { own: ["Aedric Spear"], borrowed: ["Shadow"] });
});

test("the player's choice of three is two switches, and the whole design wins over the signs", () => {
  assert.equal(linesShown({ linesSigns: false, linesDesign: false }), "class");
  assert.equal(linesShown({ linesSigns: true, linesDesign: false }), "signs");
  assert.equal(linesShown({ linesSigns: false, linesDesign: true }), "design");
  assert.equal(linesShown({ linesSigns: true, linesDesign: true }), "design");
});
