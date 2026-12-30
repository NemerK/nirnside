import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, before } from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";

// A database from before the equipped class lines were kept beside the roster's other small fields.
process.env.NIRNSIDE_DB = join(mkdtempSync(join(tmpdir(), "nirnside-class-lines-")), "test.db");

let db: typeof import("./index");
let queries: typeof import("./class-lines");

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
  const add = seed.prepare("INSERT INTO characters (id, name, class, race, alliance, level, championPoints, json) VALUES (?, ?, ?, 'Breton', 'Daggerfall Covenant', 50, 100, ?)");
  const save = (skillLines: unknown[]) => JSON.stringify({ name: "x", vampire: { isVampire: false, stage: 0 }, buffs: [], skillLines });
  // As a save with the addon's flags lists them: an own line that was swapped out is not listed at all.
  add.run("borrows", "Plays a borrowed line", "Arcanist", save([
    { name: "Herald of the Tome", category: "Class", rank: 50, active: true, ownClass: true },
    { name: "Curative Runeforms", category: "Class", rank: 50, active: true, ownClass: true },
    { name: "Animal Companions", category: "Class", rank: 50, subclassed: true, active: true },
    { name: "Two Handed", category: "Weapon", rank: 50 },
  ]));
  add.run("own", "Plays their own three", "Templar", save([
    { name: "Aedric Spear", category: "Class", active: true, ownClass: true },
    { name: "Dawn's Wrath", category: "Class", active: true, ownClass: true },
    { name: "Restoring Light", category: "Class", active: true, ownClass: true },
  ]));
  // An older addon wrote no flags: which own line the borrowed one replaced is not known.
  add.run("old", "An older save", "Templar", save([{ name: "Aedric Spear", category: "Class" }, { name: "Assassination", category: "Class", subclassed: true }]));
  add.run("broken", "A save that cannot be read", "Templar", "{not json");
  seed.close();
  db = await import("./index");
  queries = await import("./class-lines");
});

test("a stored character's equipped class lines are read from their own save, once the database opens", () => {
  const rows = db.getDb().prepare("SELECT id, classLines FROM characters ORDER BY id").all() as { id: string; classLines: string | null }[];
  const of = (id: string) => rows.find((r) => r.id === id)?.classLines;
  assert.deepEqual(JSON.parse(of("borrows") as string), { own: ["Herald of the Tome", "Curative Runeforms"], borrowed: ["Animal Companions"] });
  assert.deepEqual(JSON.parse(of("own") as string), { own: ["Aedric Spear", "Dawn's Wrath", "Restoring Light"], borrowed: [] });
  // Nothing is guessed where the save does not say; the answer is kept as "does not say", so it is not asked again.
  assert.equal(of("old"), "null");
  assert.equal(of("broken"), "null", "a save that cannot be read says nothing, and stops nobody else's being read");
});

test("only a character who plays borrowed lines is in the roster's answer", () => {
  const lines = queries.getBorrowedClassLines();
  assert.deepEqual([...lines.keys()], ["borrows"]);
  assert.deepEqual(lines.get("borrows"), { own: ["Herald of the Tome", "Curative Runeforms"], borrowed: ["Animal Companions"] });
});
