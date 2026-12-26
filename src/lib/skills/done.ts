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
 */
import { MAX_ABILITY_RANK } from "../game/skills";
import { haveState, type HaveState } from "../ui/have";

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

/** A line: how many of its skills are done in every form, of those with a rank to reach. */
export function lineDone(abilities: readonly AbilityLike[]): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const a of abilities) {
    const s = skillDone(a);
    if (!s) continue;
    total += 1;
    if (s.state === "all") done += 1;
  }
  return { done, total };
}

/** The words for a skill's mark: "All 3 forms at their last rank", "2 of 3 forms at their last rank". */
export function skillDoneWords(s: SkillDone, passive: boolean): string {
  if (passive) return s.state === "all" ? "At its last rank" : s.state === "unknown" ? "No save gives its last rank" : "Not at its last rank";
  if (s.state === "unknown") return "No save gives its ranks";
  if (s.total === 1) return s.state === "all" ? "At its last rank" : "Not at its last rank";
  if (s.state === "all") return `All ${s.total} forms at their last rank`;
  return `${s.done} of ${s.total} forms at their last rank`;
}
