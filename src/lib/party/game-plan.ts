import "server-only";
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getMeta, setMeta } from "@/lib/db";
import { getAccount } from "@/lib/db/queries";
import { findAddOnsDirs } from "@/lib/setup/install-addons";
import { GAME_PLAN_FILE, gamePlanLua, gamePlanOf, gamePlanSize } from "@/lib/goals/game-plan";
import { roster } from "./data";
import { loadPlan } from "./plan";

/**
 * Hands the plan to the game: writes `Plan.lua` into Nirnside's own addon
 * folder, wherever that addon is installed on this computer
 * (`goals/game-plan.ts` says what is in it and why a file).
 *
 * It holds to this:
 * - only Nirnside's own file in Nirnside's own addon folder is written,
 *   and nothing in SavedVariables;
 * - only when the text would differ, so the file's date is the plan's;
 * - whole or not at all: the text goes to a file beside it, which then
 *   takes the place of the old one in one step, so the game never loads
 *   half a file;
 * - the sample account is never written, and neither is an empty roster:
 *   both would wipe a real plan with nothing.
 *
 * The plan read here is the one every page reads (`loadPlan`), so the
 * game cannot be told something the Planner does not say.
 */
const ADDON = "NirnsideSnapshot";
const META_KEY = "gamePlan";

export interface GamePlanStatus {
  at: number;
  /** The addon folders the plan is in now. */
  folders: string[];
  characters: number;
  lines: number;
  /** Why nothing was written, when nothing was. */
  skipped?: "sample" | "no-roster" | "no-addon";
  errors: string[];
}

export function gamePlanStatus(): GamePlanStatus | null {
  try {
    return getMeta<GamePlanStatus>(META_KEY) ?? null;
  } catch {
    return null;
  }
}

function remember(status: GamePlanStatus): GamePlanStatus {
  try {
    setMeta(META_KEY, status);
  } catch {
    /* the plan is in the game's folder either way */
  }
  return status;
}

/** The plan as the game gets it, from the plan every page reads. */
export function currentGamePlan() {
  const characters = roster();
  const plan = loadPlan({ light: true });
  const region = getAccount()?.region ?? "EU";
  return {
    roster: characters.length,
    plan: gamePlanOf({
      region,
      characters: characters.map((c) => ({
        id: c.id,
        lines: c.skillLines.map((l) => l.name),
        steps: plan.account.byCharacter.get(c.id)?.steps ?? [],
      })),
    }),
  };
}

export function syncGamePlan(reason: string): GamePlanStatus {
  const status: GamePlanStatus = { at: Date.now(), folders: [], characters: 0, lines: 0, errors: [] };
  if (getMeta<{ kind?: string }>("dataSource")?.kind === "sample") return remember({ ...status, skipped: "sample" });

  const { roster: count, plan } = currentGamePlan();
  if (count === 0) return remember({ ...status, skipped: "no-roster" });
  const size = gamePlanSize(plan);
  status.characters = size.characters;
  status.lines = size.lines;
  const text = gamePlanLua(plan);

  const folders = findAddOnsDirs()
    .map((dir) => join(/* turbopackIgnore: true */ dir, ADDON))
    .filter((dir) => existsSync(join(/* turbopackIgnore: true */ dir, `${ADDON}.txt`)));
  if (folders.length === 0) return remember({ ...status, skipped: "no-addon" });

  let written = 0;
  for (const folder of folders) {
    const file = join(/* turbopackIgnore: true */ folder, GAME_PLAN_FILE);
    const beside = `${file}.new`;
    try {
      const now = existsSync(file) ? readFileSync(file, "utf8") : null;
      if (now !== text) {
        writeFileSync(beside, text, "utf8");
        renameSync(beside, file);
        written++;
      }
      status.folders.push(folder);
    } catch (err) {
      status.errors.push(`${folder}: ${err instanceof Error ? err.message : String(err)}`);
      try {
        rmSync(beside, { force: true });
      } catch {
        /* nothing left to tidy */
      }
    }
  }
  if (written > 0) console.log(`[nirnside] (${reason}) plan for the game: ${size.lines} line(s) on ${size.characters} character(s), written to ${written} addon folder(s).`);
  for (const error of status.errors) console.error(`[nirnside] plan for the game not written: ${error}`);
  return remember(status);
}
