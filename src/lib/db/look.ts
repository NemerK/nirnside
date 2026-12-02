import { isLookId, type LookId } from "../looks";
import { getMeta, setMeta } from "./index";

/**
 * The look Nirnside opens in: the one the player used last. Kept with what
 * the player set (`meta`), so an import never touches it. Null until a
 * look has been chosen, which means Atlas, the look the app starts in.
 */
const KEY = "look";

export function getPreferredLook(): LookId | null {
  try {
    const value = getMeta(KEY);
    return isLookId(value) ? value : null;
  } catch {
    return null;
  }
}

export function setPreferredLook(look: LookId): void {
  if (getPreferredLook() !== look) setMeta(KEY, look);
}
