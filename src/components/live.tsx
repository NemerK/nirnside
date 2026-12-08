import { liveState } from "@/lib/party/live";
import { remindedRaids } from "@/lib/party/raids";
import { LiveRefresh } from "./live-refresh";
import { RaidNotifier } from "./raids/notifier";

/**
 * In every look's frame: what keeps an open window current
 * (live-refresh.tsx), and what shows a calendar notification when a run
 * that asked for one is near (raids/notifier.tsx).
 */
export function Live() {
  const state = liveState();
  return (
    <>
      <LiveRefresh rev={state.rev} next={state.next} />
      <RaidNotifier raids={remindedRaids()} />
    </>
  );
}
