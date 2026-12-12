/**
 * Says that the plan may read differently now: a target, a role or who
 * holds a role changed, or a save brought other characters. The plan is
 * then handed to the game again (`lib/party/game-plan.ts`), a moment
 * later and once for a burst of changes.
 *
 * Only inside the running app: the importer marks the process when it
 * starts (`instrumentation.ts`), so a test or a script that changes a
 * target never writes into a game folder. Kept on `globalThis` because the
 * importer and the pages can be separate module instances of one server.
 */
const WAIT_MS = 1500;

type Marked = typeof globalThis & { __nirnsideAutoStarted?: boolean; __nirnsidePlanTimer?: ReturnType<typeof setTimeout> };

export function planChanged(reason: string): void {
  const g = globalThis as Marked;
  if (!g.__nirnsideAutoStarted) return;
  if (g.__nirnsidePlanTimer) clearTimeout(g.__nirnsidePlanTimer);
  g.__nirnsidePlanTimer = setTimeout(() => {
    g.__nirnsidePlanTimer = undefined;
    void import("../party/game-plan")
      .then((m) => m.syncGamePlan(reason))
      .catch((err) => console.error(`[nirnside] plan for the game not written: ${err instanceof Error ? err.message : err}`));
  }, WAIT_MS);
  g.__nirnsidePlanTimer.unref?.();
}
