/**
 * How Nirnside behaves, where the player may choose: each choice once,
 * with the words Setup shows for it. Pure; `store.ts` keeps the answers.
 *
 * A choice is on or off, and what it is when nobody has chosen is here
 * too. Adding one: a line in `PREFERENCES`, then read it where it applies.
 */
export const PREFERENCES = [
  {
    id: "keepSkill",
    label: "Keep the picked skill when switching characters",
    description:
      "On a character's Skills page, the skill you clicked stays picked as you go through the roster, so you can see who has what. The skill line is kept either way.",
    fallback: true,
  },
  {
    id: "planTicks",
    label: "Count my plan when ticking skill lines",
    description:
      "Off: a line is ticked when all of its active skills and their morphs are maxed. On: a planned line is ticked at its planned rank (the extra rank if you set one, otherwise the mandatory one), and a line with no plan at its last rank with every skill maxed.",
    fallback: false,
  },
] as const;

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
