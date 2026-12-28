/**
 * "What's new since you were last here" (owner, 28 December 2026: on
 * opening Nirnside, show what came with every update since the player last
 * used it).
 *
 * The entries are the hand-written ones that ship with the app
 * (`data/whats-new.json`, newest first; the launcher shows the newest five
 * of the same file). What a player has been shown is kept as the key of
 * the newest entry they closed the window on. Pure: `read.ts` reads the
 * file and keeps the key.
 *
 * Nothing here knows versions. An entry is in the file from the release it
 * describes, so "the entries above the one I saw last" is exactly "what
 * came since".
 */
export interface NewsItem {
  date: string;
  title: string;
  text: string;
}

/** With nothing remembered, an install that was here before this window existed is shown this many: what the launcher has been showing. */
export const NEWS_FIRST_TIME = 5;

/** What names an entry: its day and its title. Two entries never share both (a test holds the file to that). */
export function newsKey(item: NewsItem): string {
  return `${item.date}|${item.title}`;
}

/** The file as read, made safe: only whole entries, in the file's order. */
export function cleanNews(raw: unknown): NewsItem[] {
  const items = raw && typeof raw === "object" ? (raw as { items?: unknown }).items : null;
  if (!Array.isArray(items)) return [];
  const out: NewsItem[] = [];
  for (const it of items) {
    if (!it || typeof it !== "object") continue;
    const { date, title, text } = it as Record<string, unknown>;
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    if (typeof title !== "string" || !title.trim()) continue;
    out.push({ date, title: title.trim(), text: typeof text === "string" ? text.trim() : "" });
  }
  return out;
}

/**
 * The entries to show on opening, newest first.
 *
 * - The key seen last is in the list: everything above it.
 * - It is not (the entry was reworded, or so much came since that it left
 *   the list): everything from a later day than it. Never the whole list
 *   again because one title was mended.
 * - Nothing was ever seen: an install that already holds an account was
 *   here before this window existed and is shown the newest few; a new
 *   install is shown nothing, since nothing is new to somebody who has
 *   only just arrived.
 */
export function newsSince(items: NewsItem[], seen: string | null, established: boolean): NewsItem[] {
  if (items.length === 0) return [];
  if (seen == null) return established ? items.slice(0, NEWS_FIRST_TIME) : [];
  const at = items.findIndex((it) => newsKey(it) === seen);
  if (at >= 0) return items.slice(0, at);
  const day = seen.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return [];
  return items.filter((it) => it.date > day);
}

export interface NewsDay {
  date: string;
  items: NewsItem[];
}

/** The same entries under their days, in the order given. */
export function newsByDay(items: NewsItem[]): NewsDay[] {
  const days: NewsDay[] = [];
  for (const it of items) {
    const last = days[days.length - 1];
    if (last && last.date === it.date) last.items.push(it);
    else days.push({ date: it.date, items: [it] });
  }
  return days;
}

/** A day as the window names it: "28 December 2026". The same on every computer: the day is the file's, not a moment. */
export function newsDayLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  if (!y || !m || !d || m > 12) return date;
  return `${d} ${months[m - 1]} ${y}`;
}
