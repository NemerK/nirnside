import { liveState } from "@/lib/party/live";
import { LiveRefresh } from "./live-refresh";

/** In every look's frame: what keeps an open window current (live-refresh.tsx). */
export function Live() {
  const state = liveState();
  return <LiveRefresh rev={state.rev} next={state.next} />;
}
