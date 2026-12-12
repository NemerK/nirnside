import type { Step } from "./standing";

/**
 * The plan as the game is given it (owner, December 2026: targets set in
 * Nirnside should show in the game's Skills window).
 *
 * Nirnside writes each character's skill-line targets to one small Lua
 * file in its own addon's folder (`NirnsideSnapshot/Plan.lua`), and the
 * game reads it with the addon at login or /reloadui. That is how an app
 * outside the game hands an addon anything: the game reads an addon's
 * files only when the interface loads. So the game shows the plan as of
 * its last load, never live.
 *
 * What goes in: for each character, each skill line a target governs for
 * them, with the mandatory and the extra rank (0 where a target sets
 * none) and the line's last rank where Nirnside knows it (0 where not),
 * so the addon can draw the plan's bar over the whole line. Nothing else
 * of the account is written. The last rank came third later: an addon
 * that reads two numbers still reads this file.
 *
 * Lines are named, not numbered: a save carries a line's name and not its
 * id. The name written is the one the addon itself saved for that
 * character (`zo_strformat("<<1>>", …)` of the game's name), so the addon
 * finds the line by making the name the same way. A line the character
 * has not discovered goes by the target's own name.
 *
 * Pure: steps in, a table and its text out. The writing is in
 * `lib/party/game-plan.ts`.
 */

/** The format the addon checks before it reads anything. */
export const GAME_PLAN_VERSION = 1;

/** The global the file sets, and the addon reads. */
export const GAME_PLAN_GLOBAL = "NirnsidePlan";

/** The file's name inside the addon's folder. Listed in the addon's manifest. */
export const GAME_PLAN_FILE = "Plan.lua";

/** [mandatory rank, extra rank, the line's last rank]; 0 where there is none or it is not known. */
export type GamePlanLine = [number, number, number];

export interface GamePlan {
  /** The megaserver the account is on, as the save says it ("EU" or "NA"). */
  region: string;
  /** Character id → the line's name → its two ranks. */
  characters: Record<string, Record<string, GamePlanLine>>;
}

const rankOf = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.min(999, Math.trunc(n)) : 0);

const key = (name: string) => name.trim().toLowerCase();

/**
 * The plan for the game, from where everyone stands. A character with no
 * skill-line target is left out, and so is a step that asks for no rank.
 */
export function gamePlanOf(input: {
  region: string;
  characters: { id: string; lines: string[]; steps: (Pick<Step, "domain" | "name" | "mandatory" | "extra"> & { cap?: number | null })[] }[];
}): GamePlan {
  const characters: GamePlan["characters"] = {};
  for (const c of [...input.characters].sort((a, b) => a.id.localeCompare(b.id))) {
    const saved = new Map(c.lines.map((name) => [key(name), name]));
    const lines: [string, GamePlanLine][] = [];
    for (const step of c.steps) {
      if (step.domain !== "skillline") continue;
      const mandatory = rankOf(step.mandatory);
      // An extra rank only counts above the mandatory one.
      const above = rankOf(step.extra);
      const extra = above > mandatory ? above : 0;
      if (mandatory === 0 && extra === 0) continue;
      const name = saved.get(key(step.name)) ?? step.name.trim();
      if (!name) continue;
      // A last rank below what the plan asks cannot be the line's: it is left unknown.
      const last = rankOf(step.cap);
      lines.push([name, [mandatory, extra, last >= Math.max(mandatory, extra) ? last : 0]]);
    }
    if (lines.length === 0 || !c.id) continue;
    lines.sort((a, b) => a[0].localeCompare(b[0]));
    characters[c.id] = Object.fromEntries(lines);
  }
  return { region: input.region, characters };
}

/** How many characters and lines a plan carries. */
export function gamePlanSize(plan: GamePlan): { characters: number; lines: number } {
  const all = Object.values(plan.characters);
  return { characters: all.length, lines: all.reduce((n, lines) => n + Object.keys(lines).length, 0) };
}

/** A Lua string: quotes, backslashes and control characters escaped; UTF-8 left as it is. */
export function luaString(text: string): string {
  let out = '"';
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (ch === "\\") out += "\\\\";
    else if (ch === '"') out += '\\"';
    else if (ch === "\n") out += "\\n";
    else if (ch === "\r") out += "\\r";
    else if (code < 32 || code === 127) out += `\\${String(code).padStart(3, "0")}`;
    else out += ch;
  }
  return `${out}"`;
}

/**
 * The file's text. The same plan always gives the same text (no time in
 * it), so a file is only written again when the plan changed.
 */
export function gamePlanLua(plan: GamePlan): string {
  const out: string[] = [
    "-- Written by the Nirnside app: your Planner's skill-line targets, for the",
    "-- game's Skills window. Change them in Nirnside, not here: this file is",
    "-- written again whenever the plan changes. The game reads it at login or",
    "-- /reloadui. Each line is { mandatory rank, extra rank, the line's last",
    "-- rank }; 0 means none, or not known.",
    `${GAME_PLAN_GLOBAL} = {`,
    `  version = ${GAME_PLAN_VERSION},`,
    `  region = ${luaString(plan.region)},`,
    "  characters = {",
  ];
  for (const [id, lines] of Object.entries(plan.characters)) {
    out.push(`    [${luaString(id)}] = {`);
    for (const [name, [mandatory, extra, last]] of Object.entries(lines)) {
      out.push(`      [${luaString(name)}] = { ${mandatory}, ${extra}, ${last} },`);
    }
    out.push("    },");
  }
  out.push("  },", "}", "");
  return out.join("\n");
}
