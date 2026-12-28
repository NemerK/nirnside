import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getMeta, setMeta } from "../db/index";
import { getPreferences } from "../prefs/store";
import { cleanNews, newsKey, newsSince, type NewsItem } from "./since";

/**
 * The server's side of "What's new since you were last here"
 * (`since.ts` has the rule): the entries that ship with the app, and the
 * one this install was shown last.
 *
 * The file is read once for the life of the server: it comes with the app
 * and only an update, which starts a new server, changes it. What was seen
 * is one of the player's own settings (`meta['whats-new']`), never touched
 * by an import.
 */
const FILE = join(process.cwd(), "data", "whats-new.json");
const META = "whats-new";

let shipped: NewsItem[] | null = null;

/** Every entry that ships with this version, newest first. Empty when the file is missing or unreadable. */
export function readNews(): NewsItem[] {
  if (shipped) return shipped;
  try {
    shipped = cleanNews(JSON.parse(readFileSync(FILE, "utf8")));
  } catch {
    shipped = [];
  }
  return shipped;
}

function seenKey(): string | null {
  const kept = getMeta<{ seen?: unknown }>(META);
  return kept && typeof kept.seen === "string" ? kept.seen : null;
}

/** Remember that the player has been shown everything up to this entry. False for a key that is not in the list. */
export function markNewsSeen(key: unknown): boolean {
  if (typeof key !== "string" || !readNews().some((it) => newsKey(it) === key)) return false;
  setMeta(META, { seen: key, at: Date.now() });
  return true;
}

export interface NewsOnOpen {
  /** What to show now, newest first. Empty: nothing came since. */
  items: NewsItem[];
  /** The key to remember once shown (or at once, when there is nothing to show). Null: no entries at all. */
  newest: string | null;
  /** Nothing to show, but what is remembered is behind: the window remembers `newest` without opening. */
  record: boolean;
}

/** What a window that has just been opened shows. With the choice turned off, nothing, and what came is still counted as seen. */
export function newsOnOpen(): NewsOnOpen {
  const all = readNews();
  if (all.length === 0) return { items: [], newest: null, record: false };
  const newest = newsKey(all[0]);
  const seen = seenKey();
  const wanted = getPreferences().whatsNew;
  // An install that has read an account was here before; one that has not has only just arrived.
  const established = getMeta("account") != null;
  const items = wanted ? newsSince(all, seen, established) : [];
  return { items, newest, record: items.length === 0 && seen !== newest };
}
