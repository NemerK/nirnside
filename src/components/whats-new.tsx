import { newsOnOpen } from "@/lib/whats-new/read";
import { WhatsNewOnOpen } from "./whats-new-window";

/**
 * "What's new since you were last here" (owner, 28 December 2026), in
 * every look's frame through `Live`. The rule is in
 * `lib/whats-new/since.ts`; this only asks it and hands the answer to the
 * window. Never throws: the frame must draw.
 */
export function WhatsNew() {
  let news: ReturnType<typeof newsOnOpen>;
  try {
    news = newsOnOpen();
  } catch {
    return null;
  }
  if (!news.newest || (news.items.length === 0 && !news.record)) return null;
  return <WhatsNewOnOpen items={news.items} newest={news.newest} />;
}
