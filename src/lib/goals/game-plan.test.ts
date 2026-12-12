import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseLua } from "../snapshot/lua-parser";
import { GAME_PLAN_FILE, GAME_PLAN_GLOBAL, GAME_PLAN_VERSION, gamePlanLua, gamePlanOf, gamePlanSize, luaString } from "./game-plan";

const step = (name: string, mandatory: number | null, extra: number | null, domain: "skillline" | "ability" | "script" = "skillline", cap: number | null = null) => ({ domain, name, mandatory, extra, cap });

test("gives each character the lines a target governs, with both ranks", () => {
  const plan = gamePlanOf({
    region: "EU",
    characters: [
      { id: "200", lines: ["Scrying", "Excavation"], steps: [step("Scrying", null, 7, "skillline", 10), step("Excavation", 4, 7, "skillline", 10)] },
      { id: "100", lines: ["Scrying"], steps: [step("Scrying", 10, null)] },
    ],
  });
  assert.deepEqual(plan, {
    region: "EU",
    characters: {
      "100": { Scrying: [10, 0, 0] },
      "200": { Excavation: [4, 7, 10], Scrying: [0, 7, 10] },
    },
  });
  assert.deepEqual(gamePlanSize(plan), { characters: 2, lines: 3 });
});

test("names a line as the character's own save names it", () => {
  const plan = gamePlanOf({
    region: "EU",
    characters: [{ id: "1", lines: ["Dawn's Wrath", "Soul Magic"], steps: [step("  dawn's wrath ", 50, null), step("Psijic Order", 10, null)] }],
  });
  // The saved spelling where the character has the line; the target's own where it is not discovered yet.
  assert.deepEqual(Object.keys(plan.characters["1"]), ["Dawn's Wrath", "Psijic Order"]);
});

test("leaves out what asks for no rank, what is not a skill line, and who has no target", () => {
  const plan = gamePlanOf({
    region: "NA",
    characters: [
      { id: "1", lines: [], steps: [step("Scrying", null, null), step("Render Flesh", 4, null, "ability"), step("Soul Magic", 0, 0)] },
      { id: "2", lines: [], steps: [] },
      { id: "", lines: [], steps: [step("Scrying", 3, null)] },
    ],
  });
  assert.deepEqual(plan.characters, {});
});

test("counts an extra rank only above the mandatory one, and whole ranks only", () => {
  const plan = gamePlanOf({
    region: "EU",
    characters: [{ id: "1", lines: [], steps: [step("Scrying", 7, 7), step("Excavation", 7, 4), step("Soul Magic", 3.9, 6.2), step("Legerdemain", -2, Number.NaN)] }],
  });
  assert.deepEqual(plan.characters["1"], { Excavation: [7, 0, 0], Scrying: [7, 0, 0], "Soul Magic": [3, 6, 0] });
});

test("gives a line's last rank only where it can be the line's", () => {
  const plan = gamePlanOf({
    region: "EU",
    characters: [{ id: "1", lines: [], steps: [step("Scrying", 4, 7, "skillline", 10), step("Bow", 42, 50, "skillline", 50), step("Odd", 4, 7, "skillline", 6), step("None", 4, null)] }],
  });
  assert.deepEqual(plan.characters["1"], { Bow: [42, 50, 50], None: [4, 0, 0], Odd: [4, 7, 0], Scrying: [4, 7, 10] });
});

test("the file's text reads back as the same plan", () => {
  const plan = gamePlanOf({
    region: "EU",
    characters: [
      { id: "8798292046125435", lines: ["Dawn's Wrath"], steps: [step("Dawn's Wrath", 42, 50), step('Odd "name" \\ here', 2, null), step("Línea nueva", null, 3)] },
      { id: "8798292046125436", lines: [], steps: [step("Scrying", null, 7)] },
    ],
  });
  const text = gamePlanLua(plan);
  const read = parseLua(text)[GAME_PLAN_GLOBAL] as { version: number; region: string; characters: Record<string, Record<string, number[]>> };
  assert.equal(read.version, GAME_PLAN_VERSION);
  assert.equal(read.region, "EU");
  assert.deepEqual(read.characters, plan.characters);
  // The same plan is the same text: a file is written again only when the plan changed.
  assert.equal(gamePlanLua(plan), text);
  assert.ok(text.endsWith("}\n"));
});

test("an empty plan is still a whole file, so targets taken away leave the game too", () => {
  const text = gamePlanLua(gamePlanOf({ region: "EU", characters: [] }));
  const read = parseLua(text)[GAME_PLAN_GLOBAL] as { characters: unknown };
  assert.ok(read.characters !== undefined);
  assert.equal(Object.keys(read.characters as object).length, 0);
});

test("escapes what would end a Lua string early", () => {
  assert.equal(luaString('a"b\\c'), '"a\\"b\\\\c"');
  assert.equal(luaString("line\nbreak\r"), '"line\\nbreak\\r"');
  assert.equal(luaString("tab\there"), '"tab\\009here"');
  assert.equal(luaString("Línea"), '"Línea"');
});

test("the addon loads the plan before the file that draws it, and ships with none", () => {
  const folder = join(process.cwd(), "addon", "NirnsideSnapshot");
  const files = readFileSync(join(folder, "NirnsideSnapshot.txt"), "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.endsWith(".lua"));
  assert.ok(files.indexOf(GAME_PLAN_FILE) > files.indexOf("NirnsideSnapshot.lua"));
  assert.ok(files.indexOf("PlanMarks.lua") > files.indexOf(GAME_PLAN_FILE));
  // The file the addon comes with holds no plan: a player's own is written by the app.
  const shipped = parseLua(readFileSync(join(folder, GAME_PLAN_FILE), "utf8"));
  assert.equal(shipped[GAME_PLAN_GLOBAL] ?? null, null);
  // The addon reads the global and the format this module writes.
  const marks = readFileSync(join(folder, "PlanMarks.lua"), "utf8");
  assert.ok(marks.includes(`local plan = ${GAME_PLAN_GLOBAL}\n`));
  assert.ok(marks.includes(`local PLAN_VERSION = ${GAME_PLAN_VERSION}\n`));
  // The version /nirnplan check says is the addon's own.
  const version = readFileSync(join(folder, "NirnsideSnapshot.txt"), "utf8").match(/^## Version: (.+)$/m)?.[1].trim();
  assert.ok(version && marks.includes(`local VERSION = "${version}"`));
});
