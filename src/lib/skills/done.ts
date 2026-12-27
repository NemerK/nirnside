/**
 * Is a skill done? (owner, December 2026: a tick on a skill that is done,
 * and a mark outside it when the skill and both of its morphs are.)
 *
 * "Done" is the save's own answer and nothing more: a form of a skill is
 * done when the save shows it at its last rank. For an active or ultimate
 * that is the game's cap for a form (`MAX_ABILITY_RANK`); for a passive it
 * is the last rank the save gives for that passive (`maxRank`).
 *
 * The game keeps a rank for each of a skill's three forms by itself: the
 * first form, and each morph, whether or not it is the one taken now. So a
 * skill can be done in one form, two or all three, and a form that is not
 * the one taken can still be done. (Seen on the owner's save: 1,169 skills
 * with all three forms at rank IV, 316 with one or two.)
 *
 * Purchased is another fact and is shown as its own: a form the save shows
 * at its last rank is done even where the skill is not purchased now (the
 * game remembers the rank through a respec). Where the save gives no rank:
 * a skill that is not purchased is not done; one that is purchased is not
 * known, and is shown as that.
 *
 * A line is finished when every active and ultimate skill of it is done in
 * every form (owner, December 2026: a checkmark on finished skill lines,
 * per character). That is another fact than the line's own rank: a line at
 * rank 50 can still have skills to level.
 *
 * Passives are not part of it (owner, December 2026: "only active skills
 * and their morphs"). A passive has no progress of its own: it becomes
 * purchasable as the line's rank rises and is bought with skill points,
 * so it says how points were spent, not how far the line was leveled. A
 * passive keeps its own tick in the skill book and counts for no line. A
 * line of passives alone (a race's, a craft's) has nothing to finish and
 * carries no mark.
 */
import { MAX_ABILITY_RANK } from "../game/skills";
import type { SkillMorph } from "../snapshot/schema";
import { haveState, type HaveState } from "../ui/have";
import { abilityIsKnown } from "./ability";

/** A yes, a no, or the save does not say. */
export type Done = boolean | null;

interface FormLike {
  rank: number | null;
}

interface AbilityLike {
  purchased: boolean;
  passive: boolean;
  crafted: boolean;
  rank: number;
  maxRank: number | null;
  morphs: readonly FormLike[];
}

/** One form of an active or ultimate: at the game's last rank for a form? */
export function formDone(form: FormLike, skillPurchased: boolean): Done {
  if (form.rank == null) return skillPurchased ? null : false;
  return form.rank >= MAX_ABILITY_RANK;
}

/** A passive: purchased and at the last rank the save gives for it? */
export function passiveDone(ability: Pick<AbilityLike, "purchased" | "rank" | "maxRank">): Done {
  if (!ability.purchased) return false;
  if (ability.maxRank == null || ability.maxRank <= 0) return null;
  return ability.rank >= ability.maxRank;
}

export interface SkillDone {
  /** All, some or none of its forms are done; unknown where no form's rank is told. */
  state: HaveState;
  /** Forms done. */
  done: number;
  /** Forms it has: three for a skill with morphs, one for a passive. */
  total: number;
  /** Each form in the save's order (first form, then the morphs). */
  forms: Done[];
}

/**
 * A whole skill: every form of it. Null for what has no rank to reach (a
 * scribed skill: its grimoire is unlocked or not, and that is said elsewhere).
 */
export function skillDone(ability: AbilityLike): SkillDone | null {
  if (ability.crafted) return null;
  const forms: Done[] = ability.passive
    ? [passiveDone(ability)]
    : ability.morphs.length > 0
      ? ability.morphs.map((m) => formDone(m, ability.purchased))
      : // An older save with no forms listed: the skill's own rank is all there is.
        [formDone({ rank: ability.purchased ? ability.rank : null }, ability.purchased)];
  const done = forms.filter((f) => f === true).length;
  const known = forms.some((f) => f != null);
  return { state: known ? haveState(done, forms.length) : "unknown", done, total: forms.length, forms };
}

/** How many of a line's active and ultimate skills are done in every form. Passives are not counted. */
export interface LineDone {
  done: number;
  total: number;
}

/**
 * A line: how many of its active and ultimate skills are done in every
 * form. Passives are left out (they are bought, not leveled), and so is
 * what has no rank to reach.
 */
export function lineDone(abilities: readonly AbilityLike[]): LineDone {
  let done = 0;
  let total = 0;
  for (const a of abilities) {
    if (a.passive) continue;
    const s = skillDone(a);
    if (!s) continue;
    total += 1;
    if (s.state === "all") done += 1;
  }
  return { done, total };
}

/**
 * The same count for a line as a save carries it, read as the skill book
 * reads it (purchased is `abilityIsKnown`, so the two never disagree).
 */
export function saveLineDone(abilities: readonly SkillMorph[]): LineDone {
  return lineDone(
    abilities.map((a) => ({
      purchased: abilityIsKnown(a),
      passive: a.passive === true,
      crafted: a.crafted === true,
      rank: a.rank,
      maxRank: a.maxRank ?? null,
      morphs: a.morphs ?? [],
    })),
  );
}

/** Finished: the line has active or ultimate skills, and every one of them is done in every form. */
export function lineFinished(line: LineDone | null | undefined): boolean {
  return !!line && line.total > 0 && line.done >= line.total;
}

/** A line's mark: all, some or none of its skills done; unknown where it has none to level (passives alone). */
export function lineDoneState(line: LineDone): HaveState {
  return haveState(line.done, line.total);
}

/** The words for a line's mark: "All 14 skills at their last rank in every form", "12 of 14 skills …". */
export function lineDoneWords(line: LineDone): string {
  if (line.total <= 0) return "No skills to level";
  const skills = line.total === 1 ? "skill" : "skills";
  if (line.done >= line.total) return line.total === 1 ? "Its one skill is at its last rank in every form" : `All ${line.total} ${skills} at their last rank in every form`;
  return `${line.done} of ${line.total} ${skills} at their last rank in every form`;
}

/** The words for a skill's mark: "All 3 forms at their last rank", "2 of 3 forms at their last rank". */
export function skillDoneWords(s: SkillDone, passive: boolean): string {
  if (passive) return s.state === "all" ? "At its last rank" : s.state === "unknown" ? "No save gives its last rank" : "Not at its last rank";
  if (s.state === "unknown") return "No save gives its ranks";
  if (s.total === 1) return s.state === "all" ? "At its last rank" : "Not at its last rank";
  if (s.state === "all") return `All ${s.total} forms at their last rank`;
  return `${s.done} of ${s.total} forms at their last rank`;
}
