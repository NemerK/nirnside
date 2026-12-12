import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { knownBySomeone, nameList, scribeIndex, standings, type Scribe } from "./scribing";

// Three characters who each hold a piece of one combination, and one who holds it all.
const scribe = (id: string, scripts: string[], grimoires: string[]): Scribe => ({ id, name: id, className: "Templar", scripts, grimoires });
const roster = [
  scribe("Ada", ["Physical Damage"], ["Wield Soul"]),
  scribe("Bo", ["Lingering Torment"], ["Wield Soul"]),
  scribe("Cy", ["Heroism"], []),
  scribe("Di", ["physical damage", "Lingering Torment", "Heroism"], ["wield soul"]),
  scribe("Eve", ["Physical Damage", "Lingering Torment", "Heroism"], ["Smash"]),
];
const combo = ["Physical Damage", "Lingering Torment", "Heroism"];

describe("scribeIndex", () => {
  it("says who knows a script, not that the account does", () => {
    const all = scribeIndex(roster);
    assert.deepEqual(all.whoKnows("Heroism").map((s) => s.id), ["Cy", "Di", "Eve"]);
    assert.deepEqual(all.whoKnows("HEROISM ").length, 3, "names match without case");
    assert.deepEqual(all.whoKnows("Class Mastery"), []);
    assert.equal(knownBySomeone(all, [...combo, "Class Mastery"]), 3);
  });

  it("lets a combination be scribed only by one character who has all of it", () => {
    const all = scribeIndex(roster);
    // Ada, Bo and Cy know one script each: between them, nobody can.
    assert.deepEqual(scribeIndex(roster.slice(0, 3)).whoCanScribe("Wield Soul", combo), []);
    // Eve knows all three and does not own the grimoire.
    assert.deepEqual(all.whoCanScribe("Wield Soul", combo).map((s) => s.id), ["Di"]);
    assert.deepEqual(all.whoCanScribe("Smash", combo).map((s) => s.id), ["Eve"]);
    // A part of a combination: who could use these on it.
    assert.deepEqual(all.whoCanScribe("Wield Soul", ["Physical Damage"]).map((s) => s.id), ["Ada", "Di"]);
    assert.deepEqual(all.whoOwns("Wield Soul").map((s) => s.id), ["Ada", "Bo", "Di"]);
  });

  it("narrows to the character picked", () => {
    const ada = scribeIndex(roster, "Ada");
    assert.deepEqual(ada.scribes.map((s) => s.id), ["Ada"]);
    assert.deepEqual(ada.whoKnows("Heroism"), []);
    assert.deepEqual(ada.whoCanScribe("Wield Soul", combo), []);
    assert.equal(knownBySomeone(ada, combo), 1);
    assert.deepEqual(scribeIndex(roster, null).scribes.length, 5);
  });

  it("lists everyone against one script, those still without it first", () => {
    const index = scribeIndex(roster);
    const heroism = standings(roster, (s) => index.knows(s, "Heroism"));
    assert.deepEqual(heroism.map((s) => `${s.scribe.name}:${s.has}`), ["Ada:false", "Bo:false", "Cy:true", "Di:true", "Eve:true"]);
    // A grimoire, the same way: Cy and Eve have not bought Wield Soul.
    const wield = standings(roster, (s) => index.owns(s, "Wield Soul"));
    assert.deepEqual(wield.map((s) => s.scribe.name), ["Cy", "Eve", "Ada", "Bo", "Di"]);
    assert.deepEqual(standings([], () => true), []);
  });

  it("names who, shortly", () => {
    assert.equal(nameList([]), "");
    assert.equal(nameList([{ name: "Ada" }]), "Ada");
    assert.equal(nameList([{ name: "Ada" }, { name: "Bo" }, { name: "Cy" }]), "Ada, Bo and Cy");
    assert.equal(nameList(roster, 2), "Ada, Bo and 3 more");
  });
});
