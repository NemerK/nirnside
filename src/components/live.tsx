import { keptNow, latestRead } from "@/lib/db/health";
import { liveState } from "@/lib/party/live";
import { remindedRaids } from "@/lib/party/raids";
import { LiveRefresh } from "./live-refresh";
import { Motion } from "./motion";
import { NavWait } from "./nav-wait";
import { RaidNotifier } from "./raids/notifier";
import { SaveUnread } from "./save-unread";
import { WhatsNew } from "./whats-new";

/**
 * In every look's frame: what keeps an open window current
 * (live-refresh.tsx), what a click shows while its page is on the way
 * (nav-wait.tsx), what moves when the page changes (motion.tsx), and what shows a calendar notification when a run
 * that asked for one is near (raids/notifier.tsx), what says that the
 * save file on disk could not be read (save-unread.tsx), and what came with
 * the updates since the player was last here (whats-new.tsx).
 */
export function Live() {
  const state = liveState();
  const read = unread();
  return (
    <>
      <LiveRefresh rev={state.rev} next={state.next} />
      <NavWait />
      <Motion />
      <RaidNotifier raids={remindedRaids()} />
      {read ? <SaveUnread kind={read.kind} at={read.at} /> : null}
      <WhatsNew />
    </>
  );
}

/** The last try at the save file, when it failed or came back with characters lost. Never throws: the frame must draw. */
function unread(): { kind: "cut" | "unread" | "fewer"; at: number } | null {
  try {
    const read = latestRead();
    if (read && !read.ok) return { kind: read.cutShort ? "cut" : "unread", at: read.at ?? 0 };
    return keptNow().fuller ? { kind: "fewer", at: read?.at ?? 0 } : null;
  } catch {
    return null;
  }
}
