/**
 * The addons are on ESOUI as well as in the app, so Minion may be keeping
 * them up to date too (docs/esoui.md). Both carry the same files for the
 * same version; what keeps the two from fighting is one rule, here.
 */

export interface AddonManifest {
  /** `## Version`, for people. */
  version: string | null;
  /** `## AddOnVersion`, the whole number the game itself compares. */
  addOnVersion: number | null;
}

/** An addon's version lines, from its manifest text. */
export function readManifestVersions(text: string): AddonManifest {
  const version = text.match(/^##\s*Version:\s*(.+)$/im)?.[1].trim() ?? null;
  const n = Number(text.match(/^##\s*AddOnVersion:\s*(\d+)\s*$/im)?.[1]);
  return { version, addOnVersion: Number.isFinite(n) ? n : null };
}

/**
 * What to do with one addon in one AddOns folder:
 * - `install`: it is not there;
 * - `update`: the one there is older, or says no version at all;
 * - `repair`: the same version is there; copying again restores any file
 *   that went missing and changes nothing else;
 * - `keep`: the one there is newer (Minion updated it before this Nirnside
 *   was updated). Never put an older addon over it.
 */
export function addonAction(installed: AddonManifest | null, bundled: AddonManifest): "install" | "update" | "repair" | "keep" {
  if (!installed) return "install";
  if (installed.addOnVersion != null && bundled.addOnVersion != null) {
    if (installed.addOnVersion > bundled.addOnVersion) return "keep";
    return installed.addOnVersion === bundled.addOnVersion ? "repair" : "update";
  }
  return installed.version !== null && installed.version === bundled.version ? "repair" : "update";
}
