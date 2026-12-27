import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";

process.env.NIRNSIDE_DB = join(tmpdir(), `nirnside-remember-test-${process.pid}.db`);

let dbm: typeof import("./index");

before(async () => {
  dbm = await import("./index");
});

describe("what is remembered from the database", () => {
  it("is read once and answered from memory while nothing is written", () => {
    let reads = 0;
    const read = () => dbm.remember("t:one", () => ({ n: ++reads }));
    const first = read();
    assert.equal(read(), first, "the very same answer, not a second read");
    assert.equal(read().n, 1);
    assert.equal(reads, 1);
  });

  it("is forgotten the moment this process writes anything", () => {
    let reads = 0;
    const read = () => dbm.remember("t:two", () => ++reads);
    assert.equal(read(), 1);
    dbm.setMeta("anything", { at: 1 });
    assert.equal(read(), 2, "read again after the write");
    assert.equal(read(), 2);
  });

  it("is forgotten when another connection writes (a script, a second process)", () => {
    let reads = 0;
    const read = () => dbm.remember("t:three", () => ++reads);
    assert.equal(read(), 1);
    const other = new Database(process.env.NIRNSIDE_DB as string);
    other.prepare("INSERT INTO meta (key, value) VALUES ('from-outside', '1') ON CONFLICT(key) DO UPDATE SET value = '2'").run();
    other.close();
    assert.equal(read(), 2);
  });

  it("does not keep an answer whose reading wrote", () => {
    let reads = 0;
    const read = () =>
      dbm.remember("t:four", () => {
        reads += 1;
        if (reads === 1) dbm.setMeta("made-on-first-use", true);
        return reads;
      });
    assert.equal(read(), 1);
    assert.equal(read(), 2, "the first answer was not kept");
    assert.equal(read(), 2);
  });

  it("gives a value kept under a key as it now is", () => {
    dbm.setMeta("look", "party");
    assert.equal(dbm.getMeta("look"), "party");
    assert.equal(dbm.getMeta("look"), "party");
    dbm.setMeta("look", "inkwash");
    assert.equal(dbm.getMeta("look"), "inkwash");
    assert.equal(dbm.getMeta("never-set"), null);
  });

  it("keeps one answer per set of arguments", () => {
    let reads = 0;
    const by = dbm.remembered("t:by", (id: string) => ({ id, n: ++reads }));
    assert.equal(by("a"), by("a"));
    assert.notEqual(by("a"), by("b"));
    assert.equal(reads, 2);
  });

  it("is one memory for every copy of the module", () => {
    // The server's bundles each hold their own copy of db/index.ts; what they share lives on globalThis.
    const shared = (globalThis as unknown as Record<string, { db: unknown; keptAny: Map<string, unknown> }>).__nirnsideDb;
    assert.equal(shared.db, dbm.getDb());
    dbm.remember("t:shared", () => 1);
    assert.equal(shared.keptAny.has("t:shared"), true);
  });
});

describe("the account's data and the player's settings", () => {
  it("a settings write forgets the settings and keeps the data", () => {
    let data = 0;
    let any = 0;
    const readData = () => dbm.rememberData("t:data", () => ++data);
    const readAny = () => dbm.remember("t:any", () => ++any);
    assert.deepEqual([readData(), readAny()], [1, 1]);
    dbm.settingsWrite(() => {
      dbm.getDb().prepare("INSERT INTO meta (key, value) VALUES ('a-setting', '1') ON CONFLICT(key) DO UPDATE SET value = value || '1'").run();
    });
    assert.deepEqual([readData(), readAny()], [1, 2], "the data is still remembered; the rest was read again");
  });

  it("a value kept under a key is a setting, except the account", () => {
    let data = 0;
    const readData = () => dbm.rememberData("t:data2", () => ++data);
    assert.equal(readData(), 1);
    dbm.setMeta("preferences", { keepSkill: false });
    assert.equal(readData(), 1, "a preference does not forget the data");
    assert.deepEqual(dbm.getMeta("preferences"), { keepSkill: false });
    dbm.setMeta("account", { displayName: "@someone" });
    assert.equal(readData(), 2, "the account is data");
    assert.deepEqual(dbm.getMeta("account"), { displayName: "@someone" });
  });

  it("a write nobody declared forgets everything", () => {
    let data = 0;
    const readData = () => dbm.rememberData("t:data3", () => ++data);
    assert.equal(readData(), 1);
    dbm.getDb().prepare("INSERT INTO meta (key, value) VALUES ('undeclared', '1') ON CONFLICT(key) DO UPDATE SET value = value || '1'").run();
    assert.equal(readData(), 2);
  });

  it("an undeclared write followed by a settings write still forgets the data", () => {
    let data = 0;
    const readData = () => dbm.rememberData("t:data4", () => ++data);
    assert.equal(readData(), 1);
    // As an import does: its tables first, then values under keys.
    dbm.getDb().prepare("INSERT INTO meta (key, value) VALUES ('undeclared', '1') ON CONFLICT(key) DO UPDATE SET value = value || '1'").run();
    dbm.setMeta("dataSource", { at: Date.now() });
    assert.equal(readData(), 2);
  });

  it("another connection writing during a settings write forgets the data too", () => {
    let data = 0;
    const readData = () => dbm.rememberData("t:data5", () => ++data);
    assert.equal(readData(), 1);
    dbm.settingsWrite(() => {
      const other = new Database(process.env.NIRNSIDE_DB as string);
      other.prepare("INSERT INTO meta (key, value) VALUES ('from-outside-2', '1') ON CONFLICT(key) DO UPDATE SET value = value || '1'").run();
      other.close();
      dbm.getDb().prepare("INSERT INTO meta (key, value) VALUES ('a-setting', '1') ON CONFLICT(key) DO UPDATE SET value = value || '1'").run();
    });
    assert.equal(readData(), 2);
  });

  it("nothing read inside a transaction is kept", () => {
    let reads = 0;
    const read = () => dbm.rememberData("t:txn", () => ++reads);
    const db = dbm.getDb();
    assert.throws(() =>
      db.transaction(() => {
        db.prepare("INSERT INTO meta (key, value) VALUES ('in-txn', '1') ON CONFLICT(key) DO UPDATE SET value = value || '1'").run();
        assert.equal(read(), 1);
        throw new Error("rolled back");
      })(),
    );
    assert.equal(read(), 2, "what was read before the rollback was not kept");
    assert.equal(read(), 2);
  });

  it("writing a value that is already there writes nothing", () => {
    dbm.setMeta("look", "orrery");
    const before = dbm.dbToken();
    dbm.setMeta("look", "orrery");
    assert.equal(dbm.dbToken(), before);
  });
});

describe("with the guard on (NIRNSIDE_GUARD=1), as the checks run", () => {
  it("writing into a remembered answer fails loudly, however deep", { skip: process.env.NIRNSIDE_GUARD !== "1" }, () => {
    const answer = dbm.remember("t:guarded", () => ({ list: [{ n: 1 }, { n: 0 }], names: new Map([["a", 1]]) }));
    const quiet = console.error;
    console.error = () => {};
    try {
      assert.throws(() => (answer.list[0].n = 2), /written into: t:guarded/);
      assert.throws(() => answer.list.push({ n: 3 }), /written into/);
      assert.throws(() => answer.list.sort((a, b) => a.n - b.n), /written into/);
      assert.throws(() => answer.names.set("b", 2), /written into/);
    } finally {
      console.error = quiet;
    }
    // Reading is untouched.
    assert.equal(answer.list[0].n, 1);
    assert.equal(answer.names.get("a"), 1);
    assert.deepEqual([...answer.names.keys()], ["a"]);
    assert.equal(JSON.stringify(answer.list), '[{"n":1},{"n":0}]');
    // A sorted copy is how to get another order.
    assert.deepEqual([...answer.list].sort((a, b) => a.n - b.n).map((x) => x.n), [0, 1]);
  });
});
