/**
 * Settings, laid out: the categories down the side and every adjustable
 * thing in them (owner, 28 December 2026: "anything adjustable should be
 * in its own category and changeable from there"). Pure; the pages draw it
 * (`components/settings/`).
 *
 * One list, for three uses: the rail, the search box, and a link that
 * opens Settings at one thing (`settingsHref`). A choice from
 * `prefs/list.ts` is listed by its own `category`, so a new one appears
 * here with no second entry. Everything else adjustable (the look, the
 * sections, the dailies, the pictures…) is named once below, with the
 * words somebody might type to find it.
 */
import { PREFERENCES, preferenceRow } from "../prefs/list";

export const SETTING_CATEGORIES = [
  { id: "look", label: "Look and feel", blurb: "The look, light or dark, and sounds." },
  { id: "skills", label: "Skills", blurb: "How the Skills pages behave, and what a tick means." },
  { id: "sections", label: "Sections", blurb: "Which parts of Nirnside are in the menu." },
  { id: "dailies", label: "Dailies", blurb: "Which dailies a character's Today lists." },
  { id: "profile", label: "Profile and roles", blurb: "Your pictures, and the roles you give characters." },
  { id: "notifications", label: "Notifications", blurb: "Reminders for the runs on your calendar." },
  { id: "game", label: "Game and addons", blurb: "Where your ESO data is, the addons, and the plan in the game." },
  { id: "data", label: "Data health", blurb: "What Nirnside holds, and whether it adds up." },
  { id: "about", label: "Updates and about", blurb: "This version, updates and privacy." },
] as const;

export type SettingCategoryId = (typeof SETTING_CATEGORIES)[number]["id"];

export interface SettingEntry {
  /** Unique, and the anchor of its row in the category's page. */
  id: string;
  category: SettingCategoryId;
  label: string;
  /** Other words somebody might look for it by. */
  words?: string;
}

/** What is adjustable and is not a yes-or-no choice from `prefs/list.ts`. */
const PLACED: SettingEntry[] = [
  { id: "look", category: "look", label: "Look", words: "theme style appearance party orrery lorebook inkwash aether map cards metro transit pulsar scope console sci-fi aspect class role templar prism hybrid atlas skin" },
  { id: "lookMenu", category: "look", label: "Looks in the Look menu", words: "themes retire hide show which looks selection switcher menu" },
  { id: "mode", category: "look", label: "Light or dark", words: "theme dark mode light mode night day auto" },
  { id: "borrowedLines", category: "look", label: "Borrowed skill lines", words: "subclassing subclass mixed lines aspect prism class picture design signs icons effects off character stage" },
  { id: "modules", category: "sections", label: "Sections in the menu", words: "modules hide show sidebar menu pages" },
  { id: "tracking", category: "dailies", label: "Dailies to track", words: "writs pledges world bosses riding lesson random dungeon today" },
  { id: "pictures", category: "profile", label: "Profile picture and banner", words: "avatar photo image banner" },
  { id: "roles", category: "profile", label: "Roles", words: "tank healer damage dealer icons colors labels" },
  { id: "notify", category: "notifications", label: "Calendar reminders", words: "notifications alerts raids runs bell permission" },
  { id: "folder", category: "game", label: "ESO data folder", words: "savedvariables path documents elder scrolls online find locate" },
  { id: "addons", category: "game", label: "Nirnside's addons", words: "addon snapshot catalog install minion version" },
  { id: "plan", category: "game", label: "The plan in the game", words: "nirnplan targets skills window marks bar" },
  { id: "upload", category: "game", label: "Read a save from another PC", words: "upload lua file copy" },
  { id: "health", category: "data", label: "Data health", words: "checks problems consistent save unreadable cut short restore" },
  { id: "rescan", category: "data", label: "Read the save again", words: "rescan import refresh reload" },
  { id: "update", category: "about", label: "Updates", words: "version new release download launcher" },
  { id: "news", category: "about", label: "What's new", words: "changes changelog release notes history updates list" },
  { id: "privacy", category: "about", label: "Privacy and source", words: "about license agpl github free uploaded zenimax" },
  { id: "stop", category: "about", label: "Stop Nirnside", words: "quit exit close shutdown server background" },
];

/** Every adjustable thing, in the order its category lists it: the placed ones, then the yes-or-no choices. */
export const SETTINGS: SettingEntry[] = SETTING_CATEGORIES.flatMap((c) => [
  ...PLACED.filter((e) => e.category === c.id),
  ...PREFERENCES.filter((p) => p.category === c.id && !preferenceRow(p)).map((p) => ({ id: p.id, category: c.id, label: p.label, words: p.description })),
]);

export function isSettingCategory(value: unknown): value is SettingCategoryId {
  return typeof value === "string" && SETTING_CATEGORIES.some((c) => c.id === value);
}

/** The category an address asks for (`?s=`), or the first. */
export function settingCategory(value: unknown): SettingCategoryId {
  const one = Array.isArray(value) ? value[0] : value;
  return isSettingCategory(one) ? one : SETTING_CATEGORIES[0].id;
}

/** The category after or before this one, staying at the ends (the rail does not wrap, as a list does not). */
export function neighbourCategory(from: SettingCategoryId, step: 1 | -1): SettingCategoryId {
  const i = SETTING_CATEGORIES.findIndex((c) => c.id === from);
  const next = Math.max(0, Math.min(SETTING_CATEGORIES.length - 1, i + step));
  return SETTING_CATEGORIES[next].id;
}

/** Which way the page moves between two categories: 1 down the rail, -1 up it, 0 for the same one. */
export function categoryDirection(from: SettingCategoryId, to: SettingCategoryId): 1 | -1 | 0 {
  const a = SETTING_CATEGORIES.findIndex((c) => c.id === from);
  const b = SETTING_CATEGORIES.findIndex((c) => c.id === to);
  return b > a ? 1 : b < a ? -1 : 0;
}

/** Settings opened at a category, and at one thing in it: under a look's own Setup address. */
export function settingsHref(setupHref: string, category: SettingCategoryId, entry?: string): string {
  return `${setupHref}?s=${category}${entry ? `#${entry}` : ""}`;
}

const fold = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

/**
 * What the search box finds: every word typed must be in the thing's name,
 * its category's name or its other words. Named-so first, then the rest,
 * each in the catalog's own order. `more` is what a page adds that only it
 * knows (each section's name, each daily's).
 */
export function findSettings(query: string, more: readonly SettingEntry[] = []): SettingEntry[] {
  const words = fold(query).split(" ").filter(Boolean);
  if (words.length === 0) return [];
  const categoryLabel = new Map<string, string>(SETTING_CATEGORIES.map((c) => [c.id, fold(c.label)]));
  const scored: { entry: SettingEntry; score: number; at: number }[] = [];
  [...SETTINGS, ...more].forEach((entry, at) => {
    const label = fold(entry.label);
    const rest = `${categoryLabel.get(entry.category) ?? ""} ${fold(entry.words ?? "")}`;
    let score = 0;
    for (const w of words) {
      if (label.split(" ").some((part) => part.startsWith(w))) score += 3;
      else if (label.includes(w)) score += 2;
      else if (rest.split(" ").some((part) => part.startsWith(w))) score += 1;
      else return;
    }
    scored.push({ entry, score, at });
  });
  return scored.sort((a, b) => b.score - a.score || a.at - b.at).map((s) => s.entry);
}
