import { randomUUID } from "node:crypto";
import { getDb, remember, settingsWrite } from "./index";
import { getRole } from "./roles";
import { planChanged } from "./plan-changed";
import { CLASSES } from "../game/classes";
import type { Goal, GoalDomain, GoalScope, GoalTier } from "../goals/types";
import { TIERS } from "../goals/types";
import { normalizeLineName } from "../goals/progress";
import { isExcludedLineName } from "../game/vengeance";
import { isClassMasteryLineName } from "../game/class-mastery";
import { gameRules, lineCap } from "./game-rules";

export function ensureGoalTables() {
  getDb().exec(`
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
  `);
}

const DOMAINS: GoalDomain[] = ["skillline", "ability", "script"];
const SCOPES: GoalScope[] = ["account", "character", "role", "class"];

function db() {
  ensureGoalTables();
  return getDb();
}

function rowToGoal(r: {
  id: string;
  domain: string;
  tier: string;
  scope: string;
  characterId: string | null;
  scopeKey: string | null;
  target: string;
  targetRank: number;
  extraRank?: number;
  note: string;
  createdAt: number;
}): Goal {
  const extra = Number(r.extraRank);
  return {
    id: r.id,
    domain: (DOMAINS.includes(r.domain as GoalDomain) ? r.domain : "skillline") as GoalDomain,
    tier: (TIERS.includes(r.tier as GoalTier) ? r.tier : "essential") as GoalTier,
    scope: (SCOPES.includes(r.scope as GoalScope) ? r.scope : "account") as GoalScope,
    characterId: r.characterId,
    scopeKey: r.scopeKey,
    target: r.target,
    targetRank: Number.isFinite(r.targetRank) ? r.targetRank : 0,
    extraRank: Number.isFinite(extra) ? extra : 0,
    note: r.note ?? "",
    createdAt: r.createdAt,
  };
}

/** Every target, oldest first. Remembered until the next write: read it, never write into it. */
export function listGoals(): Goal[] {
  return remember("goals", readGoals);
}

function readGoals(): Goal[] {
  const rows = db()
    .prepare(
      `SELECT id, domain, tier, scope, characterId, scopeKey, target, targetRank, extraRank, note, createdAt
       FROM goals
       ORDER BY createdAt ASC`,
    )
    .all() as Parameters<typeof rowToGoal>[0][];
  return rows.map(rowToGoal);
}

export function getGoal(id: string): Goal | null {
  const row = db()
    .prepare(
      `SELECT id, domain, tier, scope, characterId, scopeKey, target, targetRank, extraRank, note, createdAt
       FROM goals WHERE id = ?`,
    )
    .get(id) as Parameters<typeof rowToGoal>[0] | undefined;
  return row ? rowToGoal(row) : null;
}

function assertTier(tier: string): GoalTier {
  const t = tier as GoalTier;
  if (!TIERS.includes(t)) throw new Error("A tier is Essential, Optional, or Completionist.");
  return t;
}

function canonicalClass(name: string): string {
  const hit = CLASSES.find((c) => c.toLowerCase() === name.trim().toLowerCase());
  if (!hit) {
    throw new Error(`Unknown class "${name.trim()}". Live classes: ${CLASSES.join(", ")}.`);
  }
  return hit;
}

function assertScope(
  scope: string,
  characterId: string | null,
  scopeKey: string | null,
): { scope: GoalScope; characterId: string | null; scopeKey: string | null } {
  const s = scope as GoalScope;
  if (!SCOPES.includes(s)) {
    throw new Error("A target applies to the account, a role, a class, or one character.");
  }
  if (s === "account") return { scope: s, characterId: null, scopeKey: null };
  if (s === "character") {
    const id = (characterId ?? "").trim();
    if (!id) throw new Error("Pick a character for a personal target.");
    return { scope: s, characterId: id, scopeKey: null };
  }
  const key = (scopeKey ?? "").trim();
  if (!key) throw new Error(s === "role" ? "Pick a role." : "Pick a class.");
  if (s === "role") {
    if (!getRole(key)) throw new Error("That role is gone. Pick an existing role.");
    return { scope: s, characterId: null, scopeKey: key };
  }
  return { scope: s, characterId: null, scopeKey: canonicalClass(key) };
}

function assertSkillLineRanks(
  name: string,
  mandatory: number,
  extra: number,
): { targetRank: number; extraRank: number } {
  if (isClassMasteryLineName(name) || isExcludedLineName(name)) {
    throw new Error(`${name} is not a rank line.`);
  }
  const cap = lineCap(name);
  if (cap == null) throw new Error(`No confirmed rank cap for ${name}.`);
  if (!Number.isInteger(mandatory) || mandatory < 0 || mandatory > cap) {
    throw new Error(`${name} mandatory rank must be a whole number from 0 to ${cap}.`);
  }
  if (!Number.isInteger(extra) || extra < 0 || extra > cap) {
    throw new Error(`${name} extra rank must be a whole number from 0 to ${cap}.`);
  }
  const extraRank = extra > mandatory ? extra : 0;
  if (mandatory === 0 && extraRank === 0) {
    throw new Error("Set a mandatory rank, an extra rank, or both.");
  }
  return { targetRank: mandatory, extraRank };
}

function assertTarget(domain: GoalDomain, target: string): string {
  const name = domain === "skillline" ? normalizeLineName(target) : target.trim().replace(/\s+/g, " ");
  if (!name) throw new Error("Pick what to target.");
  if (name.length > 100) throw new Error("Names are 100 characters or fewer.");
  return name;
}

function duplicate(
  domain: GoalDomain,
  scope: GoalScope,
  characterId: string | null,
  scopeKey: string | null,
  target: string,
  exceptId?: string,
): Goal | null {
  const rows = listGoals().filter(
    (g) =>
      g.domain === domain &&
      g.scope === scope &&
      (g.characterId ?? "") === (characterId ?? "") &&
      (g.scopeKey ?? "") === (scopeKey ?? "") &&
      g.target.toLowerCase() === target.toLowerCase() &&
      g.id !== exceptId,
  );
  return rows[0] ?? null;
}

export function createGoal(input: {
  domain?: string;
  tier?: string;
  scope: string;
  characterId?: string | null;
  scopeKey?: string | null;
  target?: string;
  /** Legacy field name for skill-line targets (old editor + tests). */
  lineName?: string;
  targetRank?: number;
  extraRank?: number;
  note?: string;
}): Goal {
  return settingsWrite(() => writeCreateGoal(input));
}

function writeCreateGoal(input: {
  domain?: string;
  tier?: string;
  scope: string;
  characterId?: string | null;
  scopeKey?: string | null;
  target?: string;
  /** Legacy field name for skill-line targets (old editor + tests). */
  lineName?: string;
  targetRank?: number;
  extraRank?: number;
  note?: string;
}): Goal {
  const domain = ((input.domain ?? (input.lineName ? "skillline" : "skillline")) as GoalDomain) ?? "skillline";
  if (!DOMAINS.includes(domain)) throw new Error("A target is a skill line, an ability, or a script.");
  const tier = assertTier(input.tier ?? "essential");
  const { scope, characterId, scopeKey } = assertScope(input.scope, input.characterId ?? null, input.scopeKey ?? null);
  const target = assertTarget(domain, input.target ?? input.lineName ?? "");
  const note = (input.note ?? "").trim().slice(0, 120);

  let targetRank = 0;
  let extraRank = 0;
  if (domain === "skillline") {
    const ranks = assertSkillLineRanks(target, Number(input.targetRank), Number(input.extraRank ?? 0));
    targetRank = ranks.targetRank;
    extraRank = ranks.extraRank;
  } else if (domain === "ability") {
    const rank = Number(input.targetRank ?? 0);
    const maxRank = gameRules().maxAbilityRank;
    if (!Number.isInteger(rank) || rank < 0 || rank > maxRank) {
      throw new Error(`An ability rank is 0 (its live cap) through ${maxRank}.`);
    }
    targetRank = rank;
  }

  const dup = duplicate(domain, scope, characterId, scopeKey, target);
  if (dup) {
    throw new Error("That target already exists for this scope.");
  }

  const goal: Goal = {
    id: randomUUID(),
    domain,
    tier,
    scope,
    characterId,
    scopeKey,
    target,
    targetRank,
    extraRank,
    note,
    createdAt: Date.now(),
  };
  db()
    .prepare(
      `INSERT INTO goals (id, domain, tier, scope, characterId, scopeKey, target, targetRank, extraRank, note, createdAt)
       VALUES (@id, @domain, @tier, @scope, @characterId, @scopeKey, @target, @targetRank, @extraRank, @note, @createdAt)`,
    )
    .run(goal);
  planChanged("target");
  return goal;
}

/**
 * Sets a target whether or not it exists: a new one is made, and one that
 * is already there for the same audience takes the new rank and priority.
 * For setting several at once, where some may be targeted already.
 */
export function setGoal(input: Parameters<typeof createGoal>[0]): Goal {
  const domain = (input.domain ?? "skillline") as GoalDomain;
  if (!DOMAINS.includes(domain)) throw new Error("A target is a skill line, an ability, or a script.");
  const { scope, characterId, scopeKey } = assertScope(input.scope, input.characterId ?? null, input.scopeKey ?? null);
  const target = assertTarget(domain, input.target ?? input.lineName ?? "");
  const existing = duplicate(domain, scope, characterId, scopeKey, target);
  if (!existing) return createGoal(input);
  return updateGoal(existing.id, { targetRank: input.targetRank, extraRank: input.extraRank, tier: input.tier });
}

export function updateGoal(
  id: string,
  patch: { targetRank?: number; extraRank?: number; note?: string; tier?: string },
): Goal {
  return settingsWrite(() => writeUpdateGoal(id, patch));
}

function writeUpdateGoal(
  id: string,
  patch: { targetRank?: number; extraRank?: number; note?: string; tier?: string },
) : Goal {
  const existing = getGoal(id);
  if (!existing) throw new Error("That target is gone.");
  let { targetRank, extraRank } = existing;
  if (patch.targetRank != null || patch.extraRank != null) {
    if (existing.domain === "ability") {
      const rank = Number(patch.targetRank ?? targetRank);
      const maxRank = gameRules().maxAbilityRank;
      if (!Number.isInteger(rank) || rank < 0 || rank > maxRank) {
        throw new Error(`An ability rank is 0 (its live cap) through ${maxRank}.`);
      }
      targetRank = rank;
      extraRank = 0;
    } else if (existing.domain === "skillline") {
      const ranks = assertSkillLineRanks(
        existing.target,
        patch.targetRank != null ? Number(patch.targetRank) : targetRank,
        patch.extraRank != null ? Number(patch.extraRank) : extraRank,
      );
      targetRank = ranks.targetRank;
      extraRank = ranks.extraRank;
    } else {
      throw new Error("Only skill-line and ability targets have a rank.");
    }
  }
  const note = patch.note != null ? patch.note.trim().slice(0, 120) : existing.note;
  const tier = patch.tier != null ? assertTier(patch.tier) : existing.tier;
  db()
    .prepare("UPDATE goals SET targetRank = ?, extraRank = ?, note = ?, tier = ? WHERE id = ?")
    .run(targetRank, extraRank, note, tier, id);
  planChanged("target");
  return { ...existing, targetRank, extraRank, note, tier };
}

export function deleteGoal(id: string): void {
  return settingsWrite(() => writeDeleteGoal(id));
}

function writeDeleteGoal(id: string) : void {
  db().prepare("DELETE FROM goals WHERE id = ?").run(id);
  planChanged("target");
}
