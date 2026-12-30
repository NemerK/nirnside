import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { dbFile } from "../data-dir";
import { stripVengeanceFromCharacter } from "../game/vengeance";
import { vampireStageOf } from "../game/curses";
import { equippedClassLines } from "../game/classes";
import { deleteExcludedCatalogAndGoals } from "./vengeance-cleanup";
import { skillLineCap } from "../game/skill-caps";

/**
 * Local SQLite database. Lives on the user's own disk only (see the privacy
 * rule). Default location is ./data/nirnside.db; override with NIRNSIDE_DB.
 */
const DB_PATH = dbFile();

/**
 * One connection and one memory for the whole process (owner, December
 * 2026: "I want everything to work in an instant").
 *
 * The server's code is built into several bundles (pages, route handlers,
 * the importer), and each has its own copy of this module. Kept on
 * `globalThis`, the connection and what is remembered from it are the same
 * for all of them, so a write through any of them is seen by all.
 */
interface Shared {
  path: string;
  db: Database.Database | null;
  /** Reads `PRAGMA data_version`: changes when another connection (a script, a second process) commits. */
  version: Database.Statement | null;
  /** Reads `total_changes()`: rows this connection has inserted, updated or deleted since it opened. */
  changes: Database.Statement | null;
  /** The database as it was when what is kept was last checked against it. */
  token: string;
  /** Answers read from what an import or a scan writes (`rememberData`). */
  keptData: Map<string, unknown>;
  /** Every other answer (`remember`). */
  keptAny: Map<string, unknown>;
  /** Inside `settingsWrite`: what is written now is the player's settings, not the account's data. */
  settingsDepth: number;
}
const SHARED_KEY = "__nirnsideDb";
const shared: Shared = ((globalThis as unknown as Record<string, Shared | undefined>)[SHARED_KEY] ??= {
  path: DB_PATH,
  db: null,
  version: null,
  changes: null,
  token: "",
  keptData: new Map(),
  keptAny: new Map(),
  settingsDepth: 0,
});

export function getDb(): Database.Database {
  if (shared.db && shared.path === DB_PATH) return shared.db;
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  // Fail a blocked read instead of hanging the page forever (the UI then
  // recovers via a real reload). Default busy_timeout is 0.
  db.pragma("busy_timeout = 4000");
  migrate(db);
  shared.path = DB_PATH;
  shared.db = db;
  shared.version = db.prepare("PRAGMA data_version").pluck();
  shared.changes = db.prepare("SELECT total_changes()").pluck();
  shared.token = "";
  shared.keptData.clear();
  shared.keptAny.clear();
  return db;
}

/**
 * What the database holds right now, as a token: it is another one after
 * any write, by this process or by any other. Two cheap reads SQLite keeps
 * for exactly this; nothing has to remember to say "I changed something".
 */
export function dbToken(): string {
  getDb();
  return `${shared.version!.get()}:${shared.changes!.get()}`;
}

/** Throw away what a write has made stale. A write nobody declared could be anything: everything goes. */
function sync(): string {
  const now = dbToken();
  if (now !== shared.token) {
    shared.keptAny.clear();
    if (shared.settingsDepth === 0) shared.keptData.clear();
    shared.token = now;
  }
  return now;
}

/** At most this many answers of a kind are kept between two writes (a search box can ask for many). */
const KEPT_MAX = 600;

/**
 * Under NIRNSIDE_GUARD=1 a remembered answer cannot be changed, and an
 * attempt is written to the log with where it came from, even where the
 * page catches the error. The checks run every page with it on, to find
 * code that writes into something it was only meant to read. Never on in a
 * release: it is slow.
 */
const GUARD = process.env.NIRNSIDE_GUARD === "1";
const guarded = new WeakMap<object, object>();
/** The guards themselves: one that is handed in again (a kept list of kept rows) is not wrapped twice. */
const guards = new WeakSet<object>();
function report(key: string, what: string): never {
  const error = new Error(`[nirnside] a remembered answer was written into: ${key} (${what})`);
  console.error(error.stack);
  throw error;
}
function guard<T>(value: T, key: string): T {
  if (value === null || typeof value !== "object" || guards.has(value as object)) return value;
  const known = guarded.get(value as object);
  if (known) return known as T;
  const collection = value instanceof Map || value instanceof Set;
  const proxy = new Proxy(value as object, {
    get(target, prop, receiver) {
      if (collection) {
        if (prop === "set" || prop === "add" || prop === "delete" || prop === "clear") return () => report(key, `.${String(prop)}()`);
        const member = Reflect.get(target, prop, target) as unknown;
        return typeof member === "function" ? (member as (...args: unknown[]) => unknown).bind(target) : member;
      }
      return guard(Reflect.get(target, prop, receiver), key);
    },
    set: (_t, prop) => report(key, `set ${String(prop)}`),
    deleteProperty: (_t, prop) => report(key, `delete ${String(prop)}`),
    defineProperty: (_t, prop) => report(key, `define ${String(prop)}`),
  });
  guarded.set(value as object, proxy);
  guards.add(proxy);
  return proxy as T;
}

function keep<T>(kept: Map<string, unknown>, key: string, read: () => T): T {
  const before = sync();
  // Inside a transaction what is read may yet be rolled back: answer, but keep nothing.
  if (shared.db!.inTransaction) return read();
  if (kept.has(key)) return kept.get(key) as T;
  const value = read();
  // A read that wrote (a table made on first use) is not kept: what it returned may be from before the write.
  if (sync() !== before) return value;
  if (kept.size >= KEPT_MAX) {
    const oldest = kept.keys().next();
    if (!oldest.done) kept.delete(oldest.value);
  }
  const stored = GUARD ? guard(value, key) : value;
  kept.set(key, stored);
  return stored;
}

/**
 * Read once, answer from memory until the database changes.
 *
 * Most of a page's time went on reading the same rows and parsing the same
 * JSON again for every page: the roster, the account (1.8 MB of it), each
 * character's save. None of it changes between two writes, and writes are
 * rare (an import, a target set). So an answer is kept under its key, and
 * thrown away with every other answer the moment the database's token moves.
 *
 * What comes back is shared by every page that asks: **never change it**.
 * Build a new array or object from it instead. Only for what depends on the
 * database alone: nothing that reads the clock, a file or the request.
 */
export function remember<T>(key: string, read: () => T): T {
  return keep(shared.keptAny, key, read);
}

/**
 * `remember`, for an answer read **only from what an import or a catalog
 * scan writes**: the tables `characters`, `items`, `stickerbook`,
 * `achievements`, the completed tables, `catalog`, `game_items`,
 * `rank_gains`, `curse_records`, and the one value `meta['account']`.
 *
 * Such an answer outlives a change to the player's own settings
 * (`settingsWrite`): setting a target does not make every character's save
 * be read and parsed again. Use it only for a reader that touches nothing
 * else: no target, role, order, preference or other `meta` value. In doubt,
 * use `remember`: that is never wrong, only sooner forgotten.
 */
export function rememberData<T>(key: string, read: () => T): T {
  return keep(shared.keptData, key, read);
}

/**
 * Runs a write to **the player's own settings and nothing else**: the tables
 * `goals`, `roles`, `character_roles`, `raids`, `gear_builds`,
 * `gallery_photos`, `profile_media`, and any `meta` value but
 * `meta['account']`. What is remembered of the account's data stays.
 *
 * A write not run through here is taken for anything at all and forgets
 * everything, so leaving a writer out costs speed and never truth. Never run
 * a write to one of the data tables through here.
 */
export function settingsWrite<T>(write: () => T): T {
  sync();
  const versionBefore = shared.version!.get();
  shared.settingsDepth += 1;
  try {
    return write();
  } finally {
    shared.settingsDepth -= 1;
    const now = dbToken();
    if (now !== shared.token) {
      shared.keptAny.clear();
      shared.token = now;
    }
    // Another connection committed meanwhile: there is no telling what, so the data goes too.
    if (shared.version!.get() !== versionBefore) shared.keptData.clear();
  }
}

type Plain = string | number | boolean | null | undefined | Record<string, unknown>;
const keyOf = (name: string, args: unknown[]) => (args.length === 0 ? name : `${name}(${JSON.stringify(args)})`);

/** A reader whose answers are remembered, one per set of arguments (plain values only). */
export function remembered<A extends Plain[], T>(name: string, read: (...args: A) => T): (...args: A) => T {
  return (...args: A) => remember(keyOf(name, args), () => read(...args));
}

/** `remembered`, for a reader of the account's data only (see `rememberData`). */
export function rememberedData<A extends Plain[], T>(name: string, read: (...args: A) => T): (...args: A) => T {
  return (...args: A) => rememberData(keyOf(name, args), () => read(...args));
}

/** A data answer if it is in memory now, without reading it when it is not. */
export function recalledData<T>(key: string): T | undefined {
  sync();
  if (shared.db!.inTransaction) return undefined;
  return shared.keptData.get(key) as T | undefined;
}

/** How many answers are remembered now (for the checks). */
export function rememberedCount(): { data: number; any: number } {
  return { data: shared.keptData.size, any: shared.keptAny.size };
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS characters (
      id              TEXT PRIMARY KEY,
      name            TEXT NOT NULL,
      class           TEXT NOT NULL,
      race            TEXT NOT NULL,
      alliance        TEXT NOT NULL,
      level           INTEGER NOT NULL,
      championPoints  INTEGER NOT NULL,
      isVampire       INTEGER NOT NULL DEFAULT 0,
      vampireStage    INTEGER NOT NULL DEFAULT 0,
      isWerewolf      INTEGER NOT NULL DEFAULT 0,
      lastSeen        INTEGER,
      sortOrder       INTEGER NOT NULL DEFAULT 0,
      json            TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS items (
      rowid           INTEGER PRIMARY KEY AUTOINCREMENT,
      itemId          INTEGER NOT NULL,
      name            TEXT NOT NULL,
      icon            TEXT,
      quality         TEXT,
      count           INTEGER NOT NULL DEFAULT 1,
      ownerCharacter  TEXT,
      location        TEXT NOT NULL,
      setName         TEXT,
      setId           INTEGER,
      trait           TEXT,
      level           INTEGER,
      equipSlot       TEXT,
      obtainable      INTEGER NOT NULL DEFAULT 1,
      bound           INTEGER NOT NULL DEFAULT 0,
      stolen          INTEGER NOT NULL DEFAULT 0,
      json            TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_items_name ON items(name);
    CREATE INDEX IF NOT EXISTS idx_items_set ON items(setName);
    CREATE INDEX IF NOT EXISTS idx_items_loc ON items(location);
    CREATE INDEX IF NOT EXISTS idx_items_owner ON items(ownerCharacter);

    CREATE TABLE IF NOT EXISTS stickerbook (
      setId      INTEGER PRIMARY KEY,
      name       TEXT NOT NULL,
      category   TEXT NOT NULL,
      total      INTEGER NOT NULL,
      collected  INTEGER NOT NULL,
      json       TEXT NOT NULL
    );

    -- Structured trial/dungeon/arena achievements as the game reports them.
    -- Drives the Pithka-style board directly: completion is never inferred.
    CREATE TABLE IF NOT EXISTS achievements (
      id           INTEGER PRIMARY KEY,
      name         TEXT NOT NULL,
      description  TEXT NOT NULL DEFAULT '',
      points       INTEGER NOT NULL DEFAULT 0,
      completed    INTEGER NOT NULL DEFAULT 0,
      category     TEXT NOT NULL DEFAULT '',
      content      TEXT NOT NULL DEFAULT '',
      title        TEXT,
      json         TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ach_content ON achievements(content);
    CREATE INDEX IF NOT EXISTS idx_ach_category ON achievements(category);

    -- The shared Tamriel catalog. One row per entry across every domain
    -- (set, skill, skillline, cp, grimoire, script, ...). 'source' encodes the
    -- accuracy rule: 'ingame' > 'community' > 'reference'. On import, higher
    -- precedence sources overwrite lower ones for the same (domain, id).
    CREATE TABLE IF NOT EXISTS catalog (
      domain     TEXT NOT NULL,
      id         TEXT NOT NULL,
      name       TEXT NOT NULL,
      category   TEXT,
      subcategory TEXT,
      source     TEXT NOT NULL DEFAULT 'reference',
      patch      TEXT,
      json       TEXT NOT NULL,
      PRIMARY KEY (domain, id)
    );
    CREATE INDEX IF NOT EXISTS idx_catalog_domain ON catalog(domain);
    CREATE INDEX IF NOT EXISTS idx_catalog_name ON catalog(domain, name);
    CREATE INDEX IF NOT EXISTS idx_catalog_cat ON catalog(domain, category);

    -- Every item the account holds now, plus every piece of the set
    -- collection, by the game's item id (src/lib/game/item-index.ts), with
    -- where it belongs. Each import brings it in line with the scan: an item
    -- sold or destroyed leaves it.
    CREATE TABLE IF NOT EXISTS game_items (
      itemId    INTEGER PRIMARY KEY,
      name      TEXT NOT NULL,
      icon      TEXT,
      kind      TEXT,
      setId     INTEGER,
      setName   TEXT,
      seenIn    TEXT NOT NULL DEFAULT '[]',
      firstSeen INTEGER NOT NULL,
      lastSeen  INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_game_items_set ON game_items(setId);
    CREATE INDEX IF NOT EXISTS idx_game_items_kind ON game_items(kind);

    -- Earned Pithka ids. Never deleted: Maelstrom Arena clears are still
    -- per-character, so a later toon's snapshot must not uncheck them.
    CREATE TABLE IF NOT EXISTS completed_achievements (
      id INTEGER PRIMARY KEY
    );
    -- Per-character earned ids. Never deleted. MSA vet is character-bound in
    -- live ESO; we union every toon's list so one clear checks the account.
    CREATE TABLE IF NOT EXISTS character_completed_achievements (
      characterId  TEXT NOT NULL,
      id           INTEGER NOT NULL,
      PRIMARY KEY (characterId, id)
    );

    -- Player-authored labels (Tank / Healer / …). Not game data; keyed by
    -- character id so a snapshot re-import cannot wipe them.
    CREATE TABLE IF NOT EXISTS roles (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      color      TEXT NOT NULL,
      sortOrder  INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS character_roles (
      characterId  TEXT NOT NULL,
      roleId       TEXT NOT NULL,
      PRIMARY KEY (characterId, roleId),
      FOREIGN KEY (roleId) REFERENCES roles(id) ON DELETE CASCADE
    );

    -- Player-authored planning targets. Not game data; keyed so a
    -- snapshot re-import cannot wipe them. scope: account = every live
    -- character; role/class/character narrow it (scopeKey = role id or
    -- class name). domain: skillline (rank target), ability, or script.
    CREATE TABLE IF NOT EXISTS goals (
      id          TEXT PRIMARY KEY,
      domain      TEXT NOT NULL DEFAULT 'skillline',
      tier        TEXT NOT NULL DEFAULT 'essential',
      scope       TEXT NOT NULL,
      characterId TEXT,
      scopeKey    TEXT,
      target      TEXT NOT NULL,
      targetRank  INTEGER NOT NULL DEFAULT 0,
      extraRank   INTEGER NOT NULL DEFAULT 0,
      note        TEXT NOT NULL DEFAULT '',
      createdAt   INTEGER NOT NULL
    );

    -- Player-authored gear builds. Not game data; a snapshot re-import
    -- must not wipe them. The json is the chosen sets and piece counts.
    CREATE TABLE IF NOT EXISTS gear_builds (
      id        TEXT PRIMARY KEY,
      name      TEXT NOT NULL,
      json      TEXT NOT NULL,
      createdAt INTEGER NOT NULL
    );

    -- Skill-line ranks that rose between two saves (progress/gains.ts):
    -- what Nirnside has learned, kept across imports.
    CREATE TABLE IF NOT EXISTS rank_gains (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      characterId TEXT NOT NULL,
      line        TEXT NOT NULL,
      fromRank    INTEGER,
      toRank      INTEGER NOT NULL,
      at          INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS rank_gains_at ON rank_gains (at);

    -- The last reading of each curse line (Vampire, Werewolf) a character
    -- was seen with (game/curses.ts): what Nirnside has learned, kept across
    -- imports, so a cured character still shows the line as it was.
    CREATE TABLE IF NOT EXISTS curse_records (
      characterId TEXT NOT NULL,
      curse       TEXT NOT NULL,
      line        TEXT NOT NULL,
      seenAt      INTEGER,
      PRIMARY KEY (characterId, curse)
    );

    -- The raid calendar: nights the player plans to raid, who goes and
    -- which Wizard's Wardrobe setups they bring. The player's own; a
    -- snapshot re-import must not wipe it. The json is the plan
    -- (game/raids.ts RaidPlan).
    CREATE TABLE IF NOT EXISTS raids (
      id        TEXT PRIMARY KEY,
      json      TEXT NOT NULL,
      createdAt INTEGER NOT NULL
    );

    -- Player photos for a character or an owned house. Not game data;
    -- a snapshot re-import must not wipe them. Files live beside the db.
    CREATE TABLE IF NOT EXISTS gallery_photos (
      id         TEXT PRIMARY KEY,
      ownerKind  TEXT NOT NULL,
      ownerId    TEXT NOT NULL,
      ext        TEXT NOT NULL,
      bytes      INTEGER NOT NULL,
      createdAt  INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_gallery_owner ON gallery_photos(ownerKind, ownerId, createdAt);

    -- Where a picture is placed: a character's space, a house's. One picture, any number of places.
    CREATE TABLE IF NOT EXISTS gallery_places (
      photoId   TEXT NOT NULL,
      kind      TEXT NOT NULL,
      ownerId   TEXT NOT NULL,
      position  INTEGER,
      addedAt   INTEGER NOT NULL,
      PRIMARY KEY (photoId, kind, ownerId)
    );
    CREATE INDEX IF NOT EXISTS idx_gallery_place ON gallery_places(kind, ownerId);
    -- A space's cover picture.
    CREATE TABLE IF NOT EXISTS gallery_covers (
      kind     TEXT NOT NULL,
      ownerId  TEXT NOT NULL,
      photoId  TEXT NOT NULL,
      PRIMARY KEY (kind, ownerId)
    );

    -- The player's own profile picture and banner. Not game data;
    -- a snapshot re-import must not wipe them. Files live beside the db.
    CREATE TABLE IF NOT EXISTS profile_media (
      kind      TEXT PRIMARY KEY,
      ext       TEXT NOT NULL,
      bytes     INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL
    );
  `);
  ensureCharacterSummaryColumns(db);
  ensureGalleryLibrary(db);
  ensureGameItemPlaceColumns(db);
  migrateCharacterRolesToMany(db);
  migrateGoalsTable(db);
  ensureGoalExtraRank(db);
  clampGoalRanks(db);
  deleteExcludedCatalogAndGoals(db);
  stripStoredVengeance(db);
  healVampireStages(db);
  healClassLines(db);
}

/**
 * Small per-character fields the roster and every page header need, kept in
 * their own columns. Reading them out of the full character JSON made SQLite
 * re-parse every character's whole snapshot (about 1 MB each on an endgame
 * account) on every page. Older databases are filled in once, here.
 */
const SUMMARY_COLUMNS: [string, string][] = [
  ["archivedAt", "INTEGER"],
  ["gold", "INTEGER"],
  ["telVar", "INTEGER"],
  ["alliancePoints", "INTEGER"],
  ["classMastery", "INTEGER"],
  ["gender", "TEXT"],
  ["mundus", "TEXT"],
  ["lines", "TEXT"],
  // The class lines the save shows equipped (game/classes.ts `equippedClassLines`), as JSON; the text `null` where the save does not say.
  ["classLines", "TEXT"],
];

/** Where each item belongs (game/item-category.ts itemPlace), added after the index shipped. */
function ensureGameItemPlaceColumns(db: Database.Database) {
  const have = new Set((db.prepare("PRAGMA table_info(game_items)").all() as { name: string }[]).map((c) => c.name));
  for (const [name, type] of [
    ["category", "TEXT"],
    ["subtype", "TEXT"],
    ["typeLabel", "TEXT"],
    ["specializedLabel", "TEXT"],
    ["placeFrom", "TEXT"],
  ] as const) {
    if (!have.has(name)) db.exec(`ALTER TABLE game_items ADD COLUMN ${name} ${type}`);
  }
  db.exec("CREATE INDEX IF NOT EXISTS idx_game_items_category ON game_items(category, subtype)");
}

function ensureCharacterSummaryColumns(db: Database.Database) {
  const have = new Set((db.prepare("PRAGMA table_info(characters)").all() as { name: string }[]).map((c) => c.name));
  for (const [name, type] of SUMMARY_COLUMNS) {
    if (!have.has(name)) db.exec(`ALTER TABLE characters ADD COLUMN ${name} ${type}`);
  }
  try {
    db.exec(`
      UPDATE characters SET
        archivedAt = json_extract(json, '$.archivedAt'),
        gold = json_extract(json, '$.gold'),
        telVar = json_extract(json, '$.telVar'),
        alliancePoints = json_extract(json, '$.alliancePoints'),
        classMastery = json_extract(json, '$.classMastery'),
        gender = json_extract(json, '$.gender'),
        mundus = json_extract(json, '$.mundus'),
        lines = (
          SELECT json_group_array(json_object(
            'name', json_extract(line.value, '$.name'),
            'category', IFNULL(json_extract(line.value, '$.category'), ''),
            'rank', IFNULL(json_extract(line.value, '$.rank'), 0),
            'subclassed', IFNULL(json_extract(line.value, '$.subclassed'), 0)
          ))
          FROM json_each(COALESCE(json_extract(characters.json, '$.skillLines'), '[]')) AS line
        )
      WHERE lines IS NULL
    `);
  } catch {
    // SQLite without JSON1: the roster falls back to parsing the JSON itself.
  }
}

/**
 * Every save said a vampire's stage was 0: the addon asked the game for a
 * stage it does not answer (game/curses.ts). The stage is in the same
 * save's effects, so stored vampires with none are read again from theirs,
 * once; an import since then sets it itself (`withCurseFlags`). A vampire
 * whose save shows no stage stays without one.
 */
function healVampireStages(db: Database.Database) {
  let rows: { id: string; buffs: string | null }[];
  try {
    rows = db.prepare("SELECT id, json_extract(json, '$.buffs') AS buffs FROM characters WHERE isVampire = 1 AND vampireStage = 0").all() as typeof rows;
  } catch {
    return; // SQLite without JSON1: the next import sets it.
  }
  const update = db.prepare("UPDATE characters SET vampireStage = @stage, json = json_set(json, '$.vampire.stage', @stage) WHERE id = @id");
  for (const row of rows) {
    let buffs: unknown;
    try {
      buffs = row.buffs ? JSON.parse(row.buffs) : null;
    } catch {
      continue;
    }
    const stage = Array.isArray(buffs) ? vampireStageOf(buffs as { abilityId?: number | null }[]) : 0;
    if (stage > 0) update.run({ id: row.id, stage });
  }
}

/**
 * Which class lines a character has equipped is kept beside the roster's
 * other small fields since the looks began to draw borrowed lines (December
 * 2026). A character stored before that is read from their own save, once;
 * an import writes it itself. The rule is the game model's, not SQL's.
 */
function healClassLines(db: Database.Database) {
  const ids = (db.prepare("SELECT id FROM characters WHERE classLines IS NULL").all() as { id: string }[]).map((r) => r.id);
  if (ids.length === 0) return;
  const read = db.prepare("SELECT json_extract(json, '$.skillLines') AS lines FROM characters WHERE id = ?");
  const update = db.prepare("UPDATE characters SET classLines = ? WHERE id = ?");
  for (const id of ids) {
    let lines: unknown = null;
    try {
      // One character at a time: a save that cannot be read says nothing, and stops nobody else's being read.
      const row = read.get(id) as { lines: string | null } | undefined;
      lines = row?.lines ? JSON.parse(row.lines) : null;
    } catch {
      // Also SQLite without JSON1: the next import writes it.
    }
    update.run(JSON.stringify(Array.isArray(lines) ? equippedClassLines(lines as Parameters<typeof equippedClassLines>[0]) : null), id);
  }
}

/** Older snapshots recorded Vengeance lines. Take them off the stored characters. */
function stripStoredVengeance(db: Database.Database) {
  const rows = db.prepare("SELECT id, json FROM characters").all() as { id: string; json: string }[];
  const update = db.prepare("UPDATE characters SET json = ? WHERE id = ?");
  for (const row of rows) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(row.json);
    } catch {
      continue;
    }
    if (!parsed || typeof parsed !== "object") continue;
    const next = stripVengeanceFromCharacter(parsed as { skillLines?: { name?: string; category?: string }[]; classMasteries?: string[] });
    if (next === parsed) continue;
    update.run(JSON.stringify(next), row.id);
  }
}

/** Old DBs keyed assignments by character id only (one role). Keep existing rows. */
function migrateCharacterRolesToMany(db: Database.Database) {
  const cols = db.prepare("PRAGMA table_info(character_roles)").all() as { name: string; pk: number }[];
  if (cols.length === 0) return;
  const pk = cols
    .filter((c) => c.pk > 0)
    .sort((a, b) => a.pk - b.pk)
    .map((c) => c.name);
  if (pk.length === 2 && pk[0] === "characterId" && pk[1] === "roleId") return;

  db.exec(`
    CREATE TABLE character_roles_new (
      characterId  TEXT NOT NULL,
      roleId       TEXT NOT NULL,
      PRIMARY KEY (characterId, roleId),
      FOREIGN KEY (roleId) REFERENCES roles(id) ON DELETE CASCADE
    );
    INSERT OR IGNORE INTO character_roles_new (characterId, roleId)
      SELECT characterId, roleId FROM character_roles;
    DROP TABLE character_roles;
    ALTER TABLE character_roles_new RENAME TO character_roles;
  `);
}

/**
 * Old DBs stored goals as skill-line rank targets only (lineName, two scopes).
 * Rebuild into the planner shape: same rows, domain=skillline, tier=essential.
 */
function migrateGoalsTable(db: Database.Database) {
  const cols = db.prepare("PRAGMA table_info(goals)").all() as { name: string }[];
  if (cols.length === 0) return;
  if (!cols.some((c) => c.name === "lineName")) return;

  db.exec(`
    CREATE TABLE goals_new (
      id          TEXT PRIMARY KEY,
      domain      TEXT NOT NULL DEFAULT 'skillline',
      tier        TEXT NOT NULL DEFAULT 'essential',
      scope       TEXT NOT NULL,
      characterId TEXT,
      scopeKey    TEXT,
      target      TEXT NOT NULL,
      targetRank  INTEGER NOT NULL DEFAULT 0,
      extraRank   INTEGER NOT NULL DEFAULT 0,
      note        TEXT NOT NULL DEFAULT '',
      createdAt   INTEGER NOT NULL
    );
    INSERT INTO goals_new (id, domain, tier, scope, characterId, scopeKey, target, targetRank, note, createdAt)
      SELECT id, 'skillline', 'essential',
             CASE WHEN scope = 'character' THEN 'character' ELSE 'account' END,
             characterId, NULL, lineName, targetRank, note, createdAt
      FROM goals;
    DROP TABLE goals;
    ALTER TABLE goals_new RENAME TO goals;
  `);
}

/** Planner-shaped databases from before extra ranks. */
function ensureGoalExtraRank(db: Database.Database) {
  const cols = db.prepare("PRAGMA table_info(goals)").all() as { name: string }[];
  if (cols.length === 0 || cols.some((c) => c.name === "extraRank")) return;
  db.exec("ALTER TABLE goals ADD COLUMN extraRank INTEGER NOT NULL DEFAULT 0");
}

/** A stored rank past the line's own cap can never be finished. Pull it back. */
function clampGoalRanks(db: Database.Database) {
  const cols = db.prepare("PRAGMA table_info(goals)").all() as { name: string }[];
  if (!cols.some((c) => c.name === "extraRank") || !cols.some((c) => c.name === "target")) return;
  const rows = db
    .prepare(
      `SELECT id, target, targetRank, extraRank FROM goals WHERE domain = 'skillline' OR domain IS NULL`,
    )
    .all() as { id: string; target: string; targetRank: number; extraRank: number }[];
  const update = db.prepare("UPDATE goals SET targetRank = ?, extraRank = ? WHERE id = ?");
  for (const row of rows) {
    const cap = skillLineCap(row.target);
    if (cap == null) continue;
    const mandatory = Math.min(Math.max(0, row.targetRank), cap);
    let extra = Math.min(Math.max(0, row.extraRank ?? 0), cap);
    if (extra <= mandatory) extra = 0;
    if (mandatory === row.targetRank && extra === (row.extraRank ?? 0)) continue;
    if (mandatory === 0 && extra === 0) continue;
    update.run(mandatory, extra, row.id);
  }
}

/** `meta['account']` is the account as the last save gave it: data. Every other value is the player's or Nirnside's own. */
const ACCOUNT_KEY = "account";

/** A value kept under a key. Remembered (the account's is 1.8 MB to parse): treat it as read-only. */
export function getMeta<T = unknown>(key: string): T | null {
  const read = () => {
    const row = getDb().prepare("SELECT value FROM meta WHERE key = ?").get(key) as { value: string } | undefined;
    return row ? (JSON.parse(row.value) as T) : null;
  };
  return key === ACCOUNT_KEY ? rememberData(`meta:${key}`, read) : remember(`meta:${key}`, read);
}

/** Keeps a value under a key. Writing what is already there writes nothing, so nothing remembered is thrown away for it. */
export function setMeta(key: string, value: unknown): void {
  const db = getDb();
  const text = JSON.stringify(value);
  const now = db.prepare("SELECT value FROM meta WHERE key = ?").get(key) as { value: string } | undefined;
  if (now && now.value === text) return;
  const write = () => {
    db.prepare("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, text);
  };
  if (key === ACCOUNT_KEY) write();
  else settingsWrite(write);
}

export const DB_FILE = DB_PATH;

/**
 * The gallery became one library (December 2026): a picture is the
 * account's, with a caption, a day, a star and a small copy, and is placed
 * in spaces by `gallery_places`. A picture from before was one character's
 * or one house's: it is placed there, once, and is on the wall like any other.
 */
function ensureGalleryLibrary(db: Database.Database): void {
  const have = new Set((db.prepare(`PRAGMA table_info(gallery_photos)`).all() as { name: string }[]).map((c) => c.name));
  const add: [string, string][] = [
    ["caption", "TEXT NOT NULL DEFAULT ''"],
    ["takenAt", "INTEGER"],
    ["star", "INTEGER NOT NULL DEFAULT 0"],
    ["onWall", "INTEGER NOT NULL DEFAULT 1"],
    ["width", "INTEGER"],
    ["height", "INTEGER"],
    ["thumb", "INTEGER NOT NULL DEFAULT 0"],
    ["hash", "TEXT"],
    ["source", "TEXT NOT NULL DEFAULT 'upload'"],
  ];
  for (const [name, type] of add) if (!have.has(name)) db.exec(`ALTER TABLE gallery_photos ADD COLUMN ${name} ${type}`);
  // Once: a picture placed again after the player took it out of its first space would be a surprise.
  const done = db.prepare(`SELECT 1 FROM meta WHERE key = 'gallery-library'`).get();
  if (done) return;
  db.transaction(() => {
    db.exec(`INSERT OR IGNORE INTO gallery_places (photoId, kind, ownerId, position, addedAt)
             SELECT id, ownerKind, ownerId, NULL, createdAt FROM gallery_photos WHERE ownerKind IN ('character', 'house')`);
    db.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES ('gallery-library', '1')`).run();
  })();
}
