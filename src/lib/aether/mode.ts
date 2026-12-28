/**
 * Aether's light and dark. A desktop follows its computer: the look takes
 * the computer's own setting until the player picks one. The choice is
 * kept in a cookie, so the server draws the right one from the first byte
 * and nothing flashes. (Inkwash does the same, for its own reasons:
 * lib/inkwash/mode.ts. Each look remembers its own, since somebody may
 * read by day in the one and play by night in the other.)
 */
export const AETHER_MODE_COOKIE = "nirnside-aether-mode";

export const AETHER_MODES = ["light", "auto", "dark"] as const;
export type AetherMode = (typeof AETHER_MODES)[number];

export function aetherMode(value: unknown): AetherMode {
  return value === "light" || value === "dark" ? value : "auto";
}

/** Runs before the first paint when the choice is "auto": takes the computer's setting. A plain string, so it can stand in the page's head. */
export const AETHER_MODE_SCRIPT = `(function(){try{var d=document.documentElement;if(!d.dataset.mode){d.dataset.mode=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}}catch(e){}})()`;
