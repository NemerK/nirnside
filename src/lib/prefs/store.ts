import { getMeta, setMeta } from "../db";
import { DEFAULT_PREFERENCES, cleanPreferences, type Preferences } from "./list";

/** The player's choices (`prefs/list.ts`), kept with what the player set: an import never touches them. */
const KEY = "preferences";

export function getPreferences(): Preferences {
  try {
    return cleanPreferences(getMeta<unknown>(KEY));
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

/** Lays the given answers over the stored ones and returns what is kept now. */
export function setPreferences(change: unknown): Preferences {
  const next = cleanPreferences(change, getPreferences());
  setMeta(KEY, next);
  return next;
}
