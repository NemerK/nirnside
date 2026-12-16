import { test } from "node:test";
import assert from "node:assert/strict";
import { curseActive, curseOfLine, cursesToKeep, linesWithKeptCurses, readCurses, withCurseFlags } from "./curses";

const line = (name: string, rank: number, cured?: boolean) => ({ name, rank, cured });

test("knows the two curse lines by their names", () => {
  assert.equal(curseOfLine("Vampire"), "vampire");
  assert.equal(curseOfLine(" werewolf "), "werewolf");
  assert.equal(curseOfLine("Soul Magic"), null);
  assert.equal(curseOfLine("Vampire Lord"), null);
});

test("a curse line in the save means the curse is on, unless the game marked it cured", () => {
  assert.equal(curseActive([line("Bow", 50), line("Vampire", 10)], "vampire"), true);
  assert.equal(curseActive([line("Vampire", 10)], "werewolf"), false);
  assert.equal(curseActive([line("Vampire", 10, true)], "vampire"), false);
  assert.equal(curseActive([], "vampire"), false);
});

test("keeps every curse line a save carries, with the save's time", () => {
  assert.deepEqual(cursesToKeep([line("Bow", 50), line("Werewolf", 7)], 1000), [{ curse: "werewolf", line: line("Werewolf", 7), seenAt: 1000 }]);
  assert.deepEqual(cursesToKeep([line("Bow", 50)], 1000), []);
  // A cured line the game still tells is kept too: it is the newer reading.
  assert.equal(cursesToKeep([line("Vampire", 10, true)], 5)[0].line.cured, true);
});

test("the last save wins; where it has no line, what was kept is shown as not active", () => {
  const kept = [{ curse: "vampire" as const, line: line("Vampire", 6), seenAt: 500 }];
  // Cursed now: the save's own reading, active.
  assert.deepEqual(readCurses([line("Vampire", 8)], kept, 900), [{ curse: "vampire", name: "Vampire", line: line("Vampire", 8), active: true, from: "save", asOf: 900 }]);
  // Cured since: the kept reading, with its own date.
  assert.deepEqual(readCurses([line("Bow", 50)], kept, 900), [{ curse: "vampire", name: "Vampire", line: line("Vampire", 6), active: false, from: "kept", asOf: 500 }]);
  // Cured, and the game still tells the line: the game's reading, not active.
  const told = readCurses([line("Vampire", 10, true)], kept, 900)[0];
  assert.deepEqual([told.active, told.from, told.line.rank, told.asOf], [false, "save", 10, 900]);
  // Never seen with a curse: nothing.
  assert.deepEqual(readCurses([line("Bow", 50)], [], 900), []);
});

test("a character can have been both: one on, one kept", () => {
  const kept = [{ curse: "werewolf" as const, line: line("Werewolf", 10), seenAt: 100 }];
  const both = readCurses([line("Vampire", 3)], kept, 900);
  assert.deepEqual(both.map((s) => [s.curse, s.active, s.from]), [["vampire", true, "save"], ["werewolf", false, "kept"]]);
  assert.deepEqual(linesWithKeptCurses([line("Vampire", 3)], both).map((l) => l.name), ["Vampire", "Werewolf"]);
  // A line the save carries is never doubled.
  assert.equal(linesWithKeptCurses([line("Vampire", 3)], readCurses([line("Vampire", 3)], [], 1)).length, 1);
});

test("sets the two flags from the lines, whatever the addon said", () => {
  const c = withCurseFlags({ id: "1", skillLines: [line("Vampire", 10)], vampire: { isVampire: false, stage: 0 }, werewolf: { isWerewolf: true } });
  assert.deepEqual([c.vampire, c.werewolf, c.id], [{ isVampire: true, stage: 0 }, { isWerewolf: false }, "1"]);
  const cured = withCurseFlags({ skillLines: [line("Werewolf", 10, true)], vampire: { isVampire: true }, werewolf: { isWerewolf: true } });
  assert.deepEqual([cured.vampire.isVampire, cured.werewolf.isWerewolf], [false, false]);
});
