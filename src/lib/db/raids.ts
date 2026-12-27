import { randomUUID } from "node:crypto";
import { getDb, settingsWrite } from "./index";
import { bumpLive } from "./live";
import { normalizeRaid, type Raid, type RaidPlan } from "../game/raids";

/**
 * The raid calendar's rows. The player's own plans: written only by the
 * player, never by an import.
 */

type Row = { id: string; json: string; createdAt: number };

function toRaid(row: Row): Raid | null {
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(row.json);
  } catch {
    return null;
  }
  const read = normalizeRaid(parsed);
  if ("error" in read) return null;
  return { id: row.id, createdAt: row.createdAt, ...read.plan };
}

export function listRaids(): Raid[] {
  const rows = getDb().prepare(`SELECT id, json, createdAt FROM raids ORDER BY createdAt`).all() as Row[];
  return rows.map(toRaid).filter((r): r is Raid => r != null);
}

export function getRaid(id: string): Raid | null {
  const row = getDb().prepare(`SELECT id, json, createdAt FROM raids WHERE id = ?`).get(id) as Row | undefined;
  return row ? toRaid(row) : null;
}

function planOrThrow(input: unknown): RaidPlan {
  const read = normalizeRaid(input);
  if ("error" in read) throw new Error(read.error);
  return read.plan;
}

export function createRaid(input: unknown): Raid {
  return settingsWrite(() => writeCreateRaid(input));
}

function writeCreateRaid(input: unknown) : Raid {
  const plan = planOrThrow(input);
  const raid: Raid = { id: randomUUID(), createdAt: Math.floor(Date.now() / 1000), ...plan };
  getDb().prepare(`INSERT INTO raids (id, json, createdAt) VALUES (?, ?, ?)`).run(raid.id, JSON.stringify(plan), raid.createdAt);
  bumpLive("raids");
  return raid;
}

export function updateRaid(id: string, input: unknown): Raid {
  return settingsWrite(() => writeUpdateRaid(id, input));
}

function writeUpdateRaid(id: string, input: unknown) : Raid {
  const plan = planOrThrow(input);
  const done = getDb().prepare(`UPDATE raids SET json = ? WHERE id = ?`).run(JSON.stringify(plan), id);
  if (done.changes === 0) throw new Error("That raid is no longer on the calendar.");
  // Every open window redraws, so each one's notifier knows the change.
  bumpLive("raids");
  return getRaid(id)!;
}

export function deleteRaid(id: string): void {
  return settingsWrite(() => writeDeleteRaid(id));
}

function writeDeleteRaid(id: string) : void {
  getDb().prepare(`DELETE FROM raids WHERE id = ?`).run(id);
  bumpLive("raids");
}
