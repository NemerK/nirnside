/**
 * How Nirnside behaves, where the player may choose: each choice once,
 * with the words Setup shows for it. Pure; `store.ts` keeps the answers.
 *
 * A choice is on or off, and what it is when nobody has chosen is here
 * too. Adding one: a line in `PREFERENCES`, then read it where it applies.
 * `category` is where Settings lists it (`settings/catalog.ts`): a choice
 * with a category shows there as a switch with no more work, and gets an
 * example beside it when one is drawn for it (`components/settings/`).
 * A choice with a `row` is one of several that a row of Settings draws
 * together (the looks in the Look menu; the two that make "Borrowed skill
 * lines"): it is found under that row, and is not listed as a switch of
 * its own.
 */
export const PREFERENCES = [
  {
    id: "keepSkill",
    category: "skills",
    label: "Keep the picked skill when switching characters",
    description:
      "On a character's Skills page, the skill you clicked stays picked as you go through the roster, so you can see who has what. The skill line is kept either way.",
    fallback: true,
  },
  {
    id: "planTicks",
    category: "skills",
    label: "Count my plan when ticking skill lines",
    description:
      "Off: a line is ticked when all of its active skills and their morphs are maxed. On: a planned line is ticked at its planned rank (the extra rank if you set one, otherwise the mandatory one), and a line with no plan at its last rank with every skill maxed.",
    fallback: false,
  },
  {
    id: "sounds",
    category: "look",
    label: "Sounds in Settings",
    description:
      "A soft tick as you move through Settings and flip a switch. Nothing plays anywhere else in Nirnside, and nothing is downloaded: the sounds are made on this computer.",
    fallback: true,
  },
  {
    id: "aspectAmbient",
    category: "look",
    label: "Drifting effects in Aspect",
    description:
      "In the Aspect look, a character's page has small things that keep moving: embers, motes of light, falling leaves. Off: only the class's main picture is drawn, and the page is calmer.",
    fallback: true,
  },
  // How a character who plays borrowed skill lines is drawn in Aspect and Prism (lib/aspect/lines.ts `linesShown`): the
  // Look page draws these two together, as one choice of three. Both off is the class's picture alone, as it always was.
  {
    id: "linesSigns",
    category: "look",
    row: "borrowedLines",
    label: "Signs for borrowed skill lines",
    description: "Keep the class's picture, and name the three lines a character plays with small signs under their name.",
    fallback: false,
  },
  {
    id: "linesDesign",
    category: "look",
    row: "borrowedLines",
    label: "One design for borrowed skill lines",
    description: "Draw the three lines a character plays as one picture, in place of the class's.",
    fallback: false,
  },
  {
    id: "whatsNew",
    category: "about",
    label: "Show what's new after an update",
    description:
      "When you open Nirnside after it has updated, a window lists what changed since you were last here. Off: nothing opens, and you can still read the list above.",
    fallback: true,
  },
  // Which looks the Look menu offers (lib/looks.ts `looksInMenu`). The Look page draws these together, on the looks themselves.
  { id: "menuPrism", category: "look", row: "lookMenu", label: "Prism in the Look menu", description: "Offer Prism in every look's Look menu.", fallback: true },
  { id: "menuAspect", category: "look", row: "lookMenu", label: "Aspect in the Look menu", description: "Offer Aspect in every look's Look menu.", fallback: true },
  { id: "menuPulsar", category: "look", row: "lookMenu", label: "Pulsar in the Look menu", description: "Offer Pulsar in every look's Look menu.", fallback: false },
  { id: "menuMetro", category: "look", row: "lookMenu", label: "Metro in the Look menu", description: "Offer Metro in every look's Look menu.", fallback: false },
  { id: "menuAether", category: "look", row: "lookMenu", label: "Aether in the Look menu", description: "Offer Aether in every look's Look menu.", fallback: true },
  { id: "menuOrrery", category: "look", row: "lookMenu", label: "Orrery in the Look menu", description: "Offer Orrery in every look's Look menu.", fallback: true },
  { id: "menuInkwash", category: "look", row: "lookMenu", label: "Inkwash in the Look menu", description: "Offer Inkwash in every look's Look menu.", fallback: false },
  { id: "menuLorebook", category: "look", row: "lookMenu", label: "Lorebook in the Look menu", description: "Offer Lorebook in every look's Look menu.", fallback: false },
  { id: "menuParty", category: "look", row: "lookMenu", label: "Party in the Look menu", description: "Offer Party in every look's Look menu.", fallback: false },
  { id: "menuAtlas", category: "look", row: "lookMenu", label: "Atlas in the Look menu", description: "Offer Atlas in every look's Look menu.", fallback: false },
] as const;

/** The row of Settings that draws this choice with others, where it is not a switch of its own. */
export function preferenceRow(p: (typeof PREFERENCES)[number]): string | null {
  return "row" in p ? p.row : null;
}

export type PreferenceId = (typeof PREFERENCES)[number]["id"];
export type Preferences = Record<PreferenceId, boolean>;

export const DEFAULT_PREFERENCES: Preferences = Object.fromEntries(PREFERENCES.map((p) => [p.id, p.fallback])) as Preferences;

/** The choices as stored or sent, made whole: an answer that is not yes or no is the default. */
export function cleanPreferences(raw: unknown, over: Preferences = DEFAULT_PREFERENCES): Preferences {
  const given = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out = { ...over };
  for (const p of PREFERENCES) {
    if (typeof given[p.id] === "boolean") out[p.id] = given[p.id] as boolean;
  }
  return out;
}
