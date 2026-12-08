import type { CharacterStanding } from "@/lib/goals/standing";
import { loadPlan } from "@/lib/party/plan";
import { PlanCards } from "./plan-cards";

/**
 * The roster's Plan view: the characters the roster's filters left, in the
 * roster's order, each as a card of what they have left. One copy for every
 * look; the look's shell maps the links.
 */
export function RosterPlan({ ids, plannerHref = "/party/planner" }: { ids: string[]; plannerHref?: string }) {
  const plan = loadPlan();
  const standings = ids.map((id) => plan.account.byCharacter.get(id)).filter((c): c is CharacterStanding => !!c);
  return <PlanCards standings={standings} people={plan.people} icons={plan.icons} plannerHref={plannerHref} />;
}

/** What the roster's Plan view is, for a page's lead line. */
export const ROSTER_PLAN_LEAD = "What each character has left on your targets, nearest first. Click a line to open it on that character.";
