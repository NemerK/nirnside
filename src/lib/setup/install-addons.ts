import { cpSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { esoRoots, envFolders } from "../snapshot/locate";
import { addonAction, readManifestVersions, type AddonManifest } from "./addon-versions";
import { GAME_PLAN_FILE } from "../goals/game-plan";

/**
 * Zero-touch addon installation. When Nirnside runs on the same PC as ESO, we
 * copy (and keep updated) our own addons into every ESO AddOns folder we find,
 * so the user never has to move files by hand. Read-only toward the game
 * otherwise: we only write our own addon folders, never touch other addons or
 * game settings, and every step is guarded so it can never crash startup.
 *
 * The addons are also on ESOUI, so Minion may be keeping them up to date
 * (docs/esoui.md). Both carry the same files for the same version, so the
 * one rule that keeps the two from fighting is: never put an older addon
 * over a newer one (`addonAction`).
 */

const ADDONS = ["NirnsideSnapshot", "NirnsideCatalog"] as const;

export interface AddonInstallResult {
  addOnsDirs: string[];
  installed: string[]; // "Addon -> dir"
  updated: string[];
  upToDate: string[];
  /** Left alone: the installed addon is newer than the one this Nirnside carries. */
  newer: string[];
  errors: string[];
}

function sourceDir(addon: string): string {
  return join(process.cwd(), "addon", addon);
}

/** An addon manifest's version lines, or null when the file cannot be read. */
function manifestOf(txtPath: string): AddonManifest | null {
  try {
    return readManifestVersions(readFileSync(txtPath, "utf8"));
  } catch {
    return null;
  }
}

/** The version and API version an addon Nirnside ships declares in its manifest. */
export function bundledAddonManifest(addon: string): { version: string | null; apiVersion: number | null } {
  try {
    const text = readFileSync(join(sourceDir(addon), `${addon}.txt`), "utf8");
    const version = text.match(/^##\s*Version:\s*(.+)$/im)?.[1].trim() ?? null;
    // A manifest may list two versions ("101050 101051"); the highest counts.
    const apis = (text.match(/^##\s*APIVersion:\s*(.+)$/im)?.[1] ?? "").split(/\s+/).map(Number).filter(Number.isFinite);
    return { version, apiVersion: apis.length ? Math.max(...apis) : null };
  } catch {
    return { version: null, apiVersion: null };
  }
}

/** Every ESO AddOns directory we can find (creating it under a real env dir). */
export function findAddOnsDirs(): string[] {
  const dirs: string[] = [];
  for (const root of esoRoots()) {
    for (const env of envFolders(root)) {
      const addOns = join(/* turbopackIgnore: true */ root, env, "AddOns");
      if (existsSync(addOns)) {
        dirs.push(addOns);
      } else if (existsSync(join(/* turbopackIgnore: true */ root, env))) {
        // The env exists (real ESO install) but no AddOns folder yet — safe to create.
        try {
          mkdirSync(addOns, { recursive: true });
          dirs.push(addOns);
        } catch {
          /* ignore */
        }
      }
    }
  }
  return Array.from(new Set(dirs));
}

export function installAddons(): AddonInstallResult {
  const result: AddonInstallResult = { addOnsDirs: [], installed: [], updated: [], upToDate: [], newer: [], errors: [] };
  const dirs = findAddOnsDirs();
  result.addOnsDirs = dirs;
  if (dirs.length === 0) return result;

  for (const addon of ADDONS) {
    const src = sourceDir(addon);
    if (!existsSync(src)) continue;
    const bundled = manifestOf(join(/* turbopackIgnore: true */ src, `${addon}.txt`));
    if (!bundled) continue;
    const srcVer = bundled.version;

    for (const dir of dirs) {
      const dest = join(/* turbopackIgnore: true */ dir, addon);
      try {
        // A folder with no manifest in it counts as there with no version: it is overwritten.
        const installed = existsSync(dest) ? (manifestOf(join(/* turbopackIgnore: true */ dest, `${addon}.txt`)) ?? { version: null, addOnVersion: null }) : null;
        const action = addonAction(installed, bundled);
        if (action === "keep") {
          result.newer.push(`${addon} ${installed?.version ?? "?"} (newer than ${srcVer ?? "?"}) -> ${dir}`);
          continue;
        }
        // The same version is copied again too: a matching Version: line used
        // to skip, which left missing files (e.g. Bindings.xml).
        // The plan the app wrote for the game stays: the addon ships an empty
        // one only so the file is always there (goals/game-plan.ts).
        cpSync(src, dest, {
          recursive: true,
          filter: (from, to) => !(basename(from) === GAME_PLAN_FILE && existsSync(to)),
        });
        if (action === "install") result.installed.push(`${addon} ${srcVer ?? "?"} -> ${dir}`);
        else if (action === "repair") result.upToDate.push(`${addon} ${srcVer ?? "?"} -> ${dir}`);
        else result.updated.push(`${addon} ${installed?.version ?? "?"} → ${srcVer ?? "?"} -> ${dir}`);
      } catch (err) {
        result.errors.push(`${addon} -> ${dir}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }
  return result;
}
