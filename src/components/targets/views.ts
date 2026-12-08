/**
 * The Planner's views of the same plan (owner, December 2026: where
 * everyone stands must be seen at once, and reaching mandatory must read
 * differently from reaching extra). Standings first, then the plan itself
 * (which targets exist, for whom); the grid stays for changing a target
 * cell by cell.
 */
export const PLANNER_VIEWS = [
  { id: "overview", label: "Standings" },
  { id: "plan", label: "The plan" },
  { id: "lines", label: "By target" },
  { id: "grid", label: "Grid" },
] as const;

export type PlannerView = (typeof PLANNER_VIEWS)[number]["id"];

/** The view an address asks for (`?view=`), Standings when it asks for none. */
export function plannerView(value: string | string[] | undefined): PlannerView {
  const v = Array.isArray(value) ? value[0] : value;
  return PLANNER_VIEWS.some((x) => x.id === v) ? (v as PlannerView) : "overview";
}
