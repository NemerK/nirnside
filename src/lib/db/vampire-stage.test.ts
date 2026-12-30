import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, before } from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";

// A database from before the stage was read from a save's effects: every vampire at stage 0.
process.env.NIRNSIDE_DB = join(mkdtempSync(join(tmpdir(), "nirnside-vampire-stage-")), "test.db");

let db: typeof import("./index");

before(async () => {
  const seed = new Database(process.env.NIRNSIDE_DB as string);
  seed.exec(`
    CREATE TABLE characters (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, class TEXT NOT NULL, race TEXT NOT NULL, alliance TEXT NOT NULL,
      level INTEGER NOT NULL, championPoints INTEGER NOT NULL, isVampire INTEGER NOT NULL DEFAULT 0,
      vampireStage INTEGER NOT NULL DEFAULT 0, isWerewolf INTEGER NOT NULL DEFAULT 0, lastSeen INTEGER,
      sortOrder INTEGER NOT NULL DEFAULT 0, json TEXT NOT NULL
    );
  `);
  const add = seed.prepare("INSERT INTO characters (id, name, class, race, alliance, level, championPoints, isVampire, json) VALUES (?, ?, 'Templar', 'Breton', 'Daggerfall Covenant', 50, 100, ?, ?)");
  const save = (isVampire: boolean, buffs: unknown[]) => JSON.stringify({ name: "x", vampire: { isVampire, stage: 0 }, buffs, skillLines: [] });
  add.run("two", "Stage two", 1, save(true, [{ name: "Boon: The Thief", abilityId: 13975 }, { name: "Vampire Stage 2", abilityId: 135399, endsAt: 5 }]));
  add.run("none", "No effect saved", 1, save(true, [{ name: "Boon: The Thief", abilityId: 13975 }]));
  add.run("mortal", "Not a vampire", 0, save(false, [{ name: "Vampire Stage 4", abilityId: 135402 }]));
  seed.close();
  db = await import("./index");
});

test("a stored vampire's stage is read from their own save's effects, once the database opens", () => {
  const rows = db.getDb().prepare("SELECT id, vampireStage, json_extract(json, '$.vampire.stage') AS inSave, json_extract(json, '$.buffs[0].name') AS kept FROM characters ORDER BY id").all();
  assert.deepEqual(rows, [
    // Somebody who is no vampire has no stage, whatever effect the save carries.
    { id: "mortal", vampireStage: 0, inSave: 0, kept: "Vampire Stage 4" },
    // A vampire whose save shows no stage stays without one: nothing is guessed.
    { id: "none", vampireStage: 0, inSave: 0, kept: "Boon: The Thief" },
    // The rest of the save is as it was.
    { id: "two", vampireStage: 2, inSave: 2, kept: "Boon: The Thief" },
  ]);
});
