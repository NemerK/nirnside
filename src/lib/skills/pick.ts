/**
 * The skill picked on a character's Skills page, as the address keeps it
 * (owner, December 2026: going through the roster with a skill picked
 * should show that skill on each character, with no more clicks).
 *
 * A skill is kept by name, not by its place in the list, and by the name
 * of its base form: two characters can have taken different morphs of one
 * skill, and each save names the skill by the form that character shows.
 * A save lists a skill's forms by slot (0 the base, 1 and 2 the morphs),
 * so the base name is the same on every character who has the line.
 *
 * Pure: the page reads the address, the book writes it.
 */
export interface PickableSkill {
  name: string;
  morphs: { slot: number; name: string }[];
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The name a picked skill is kept under: its base form's, else its own. */
export function pickKey(skill: PickableSkill): string {
  const base = skill.morphs.find((m) => m.slot === 0 && m.name.trim());
  return (base?.name ?? skill.name).trim();
}

/**
 * Where a kept skill stands in a line: found under any name it goes by, its
 * base form first. -1 when the line has no such skill.
 */
export function findPicked(skills: PickableSkill[], kept: string | null | undefined): number {
  const key = kept?.trim();
  if (!key) return -1;
  const byBase = skills.findIndex((s) => same(pickKey(s), key));
  if (byBase >= 0) return byBase;
  return skills.findIndex((s) => same(s.name, key) || s.morphs.some((m) => same(m.name, key)));
}

/** The kept form of a skill (0 base, 1 and 2 the morphs), when that skill has it; else none. */
export function keptForm(skill: PickableSkill | undefined, kept: number | null | undefined): number | null {
  if (!skill || typeof kept !== "number" || !Number.isInteger(kept)) return null;
  return skill.morphs.some((m) => m.slot === kept) ? kept : null;
}

/** The form named in an address ("0", "1", "2"), or none. */
export function formFromAddress(value: string | string[] | undefined): number | null {
  if (typeof value !== "string" || !/^[0-9]$/.test(value)) return null;
  return Number(value);
}
