"use client";

import { useSearchParams } from "next/navigation";

/**
 * The view picked on a character's page, as the address keeps it: which
 * part of Skill points, which filter, which skill line. A character's page
 * keeps all of that in its query, and none of it names the character, so
 * switching character carries it along (owner's testers, December 2026:
 * clicking through the roster with Public dungeons open must stay on
 * Public dungeons, filter included). Changing section drops it: another
 * section has other views.
 *
 * "" or "?part=public&show=left", ready to follow a path.
 */
export function useKeptView(): string {
  const query = useSearchParams().toString();
  return query ? `?${query}` : "";
}
