import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";

process.env.NIRNSIDE_DB = join(tmpdir(), `nirnside-items-shared-test-${process.pid}.db`);

let dbm: typeof import("./index");
let queries: typeof import("./items");

function add(name: string, location: string, quality: string, extra: Record<string, unknown> = {}) {
  const item = { itemId: name.length, name, location, quality, count: 1, ...extra };
  dbm
    .getDb()
    .prepare("INSERT INTO items (itemId, name, quality, location, ownerCharacter, json) VALUES (?, ?, ?, ?, ?, ?)")
    .run(item.itemId, name, quality, location, (extra.ownerCharacter as string) ?? null, JSON.stringify(item));
}

before(async () => {
  dbm = await import("./index");
  queries = await import("./items");
  add("Sword of the Dawn", "bank", "legendary", { bagCategory: "weapons" });
  add("Ash Staff", "backpack", "fine", { ownerCharacter: "Faris", bagCategory: "weapons" });
  add("Sweetroll", "backpack", "normal", { ownerCharacter: "Faris", bagCategory: "consumables" });
});

describe("item lists", () => {
  it("come in name order, whole or filtered", () => {
    assert.deepEqual(queries.getItems().map((i) => i.name), ["Ash Staff", "Sweetroll", "Sword of the Dawn"]);
    assert.deepEqual(queries.getItems({ search: "sw" }).map((i) => i.name), ["Sweetroll", "Sword of the Dawn"]);
    assert.deepEqual(queries.getItems({ location: "bank" }).map((i) => i.name), ["Sword of the Dawn"]);
    assert.deepEqual(queries.getItems({ owner: "Faris", bagCategory: "weapons" }).map((i) => i.name), ["Ash Staff"]);
    assert.deepEqual(queries.getItems({ quality: "mythic" }), []);
  });

  it("are picked from one parsed copy of the rows: a filter adds no copy to memory", () => {
    const all = queries.getItems();
    const sword = all.find((i) => i.name === "Sword of the Dawn");
    assert.equal(queries.getItems({ search: "sword" })[0], sword, "the same object, not a second parse");
    assert.equal(queries.getItems({ location: "bank" })[0], sword);
    assert.equal(queries.getItems(), all, "the whole list is kept");
    assert.notEqual(queries.getItems({ search: "sword" }), queries.getItems({ search: "sword" }), "a filtered list is made each time");
  });

  it("follow the table after a write", () => {
    add("Bow of Morning", "bank", "epic", { bagCategory: "weapons" });
    assert.deepEqual(queries.getItems({ location: "bank" }).map((i) => i.name), ["Bow of Morning", "Sword of the Dawn"]);
    dbm.getDb().prepare("DELETE FROM items WHERE name = 'Sweetroll'").run();
    assert.deepEqual(queries.getItems().map((i) => i.name), ["Ash Staff", "Bow of Morning", "Sword of the Dawn"]);
    assert.deepEqual(queries.getItems({ search: "sw" }).map((i) => i.name), ["Sword of the Dawn"]);
  });
});
