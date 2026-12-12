import { PageHead } from "@/components/party/page-head";
import { TargetsBoard } from "@/components/targets/targets-board";
import { plannerView } from "@/components/targets/views";
import { loadPlan } from "@/lib/party/plan";
import { recentRankGains } from "@/lib/db/gains";
import { gamePlanStatus } from "@/lib/party/game-plan";

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/**
 * Where everyone stands against the plan: the account at a glance, what is
 * nearly done, the ranks that just rose, everyone ranked, then each target
 * and the grid. The plan is read once by `loadPlan`, as the roster's plan
 * cards and the front page read it.
 */
export default async function PlannerPage({ searchParams }: PageProps<"/party/planner">) {
  const view = plannerView(((await searchParams) as Record<string, string | string[] | undefined>).view);
  const { goals, roles, groups, people, choices } = loadPlan();
  const onRoster = new Set(people.map((p) => p.id));
  const gains = safe(() => recentRankGains(60), []).filter((g) => onRoster.has(g.characterId));
  // The game has the plan too once it is in the addon's folder (lib/party/game-plan.ts).
  const inGame = goals.some((g) => g.domain === "skillline") && (safe(() => gamePlanStatus(), null)?.folders.length ?? 0) > 0;

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <PageHead title="Planner" lead="Where everyone stands against your targets, and what each has left." />
      {inGame ? (
        <p className="-mt-2 mb-4 max-w-[110ch] text-[13px] text-fg-muted">
          <span className="font-medium text-fg">In the game too.</span> Type <code>/nirnplan</code> in chat to see your skill-line targets in the
          Skills window: mandatory in violet, extra in blue. A change made here shows there after <code>/reloadui</code>.
        </p>
      ) : null}
      <TargetsBoard groups={groups} goals={goals} people={people} roles={roles} choices={choices} gains={gains} initialView={view} />
    </div>
  );
}
