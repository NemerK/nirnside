/**
 * Inkwash's light and dark. No one setting suits every eye (see inkwash.css),
 * so the look follows the computer's own setting until the player picks.
 * The choice is kept in a cookie, so the server draws the right one from
 * the first byte and nothing flashes.
 */
export const INKWASH_MODE_COOKIE = "nirnside-inkwash-mode";

export const INKWASH_MODES = ["light", "auto", "dark"] as const;
export type InkwashMode = (typeof INKWASH_MODES)[number];

export function inkwashMode(value: unknown): InkwashMode {
  return value === "light" || value === "dark" ? value : "auto";
}

/**
 * Runs before the first paint when the choice is "auto": takes the
 * computer's setting. A plain string, so it can stand in the page's head.
 */
export const INKWASH_MODE_SCRIPT = `(function(){try{var d=document.documentElement;if(!d.dataset.mode){d.dataset.mode=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}}catch(e){}})()`;
