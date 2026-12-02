/** What the Skill points overview and a character's own pages share. */

export const PANEL = "rounded-xl border border-border bg-surface/70";

/** The parts of one character's skill points that have a page of their own. */
export const SKILL_POINT_PARTS = ["skyshards", "quests", "group", "public"] as const;
export type SkillPointPart = (typeof SKILL_POINT_PARTS)[number];

export function skillPointPart(value: unknown): SkillPointPart {
  return SKILL_POINT_PARTS.find((p) => p === value) ?? "skyshards";
}

/**
 * A character's Skill points pages, as an Atlas address. The other looks
 * map it onto that character's own "Skill points" page (`lib/party/links.ts`).
 */
export function skillPointsHref(id: string, part?: SkillPointPart): string {
  const base = `/skill-points/${encodeURIComponent(id)}`;
  return part && part !== "skyshards" ? `${base}?part=${part}` : base;
}
