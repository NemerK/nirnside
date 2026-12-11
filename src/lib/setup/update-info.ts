import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface UpdateInfo {
  repo: string;
  ref: string;
  source: "git" | "zip" | "unknown";
  sha: string | null;
  at: string | null;
  skipped: boolean;
  /**
   * Installed from the Microsoft Store (the launcher says so: installer/store.go).
   * The Store updates such an install, so Nirnside neither looks for an
   * update nor offers one.
   */
  store: boolean;
}

const DEFAULT_REPO = "NemerK/nirnside";
const DEFAULT_REF = "main";

/**
 * What this install will track for updates (start-nirnside.cmd/.sh).
 * The account database is never part of an update.
 */
export function getUpdateInfo(): UpdateInfo {
  const store = process.env.NIRNSIDE_STORE === "1";
  const skipped = store || process.env.NIRNSIDE_SKIP_UPDATE === "1";
  let repo = process.env.NIRNSIDE_UPDATE_REPO || DEFAULT_REPO;
  let fallbackRef = process.env.NIRNSIDE_UPDATE_REF || DEFAULT_REF;
  const channelFile = join(process.cwd(), "nirnside-channel.json");
  if (existsSync(channelFile) && !process.env.NIRNSIDE_UPDATE_REPO) {
    try {
      const ch = JSON.parse(readFileSync(channelFile, "utf8")) as { repo?: string; ref?: string };
      if (ch.repo) repo = ch.repo;
      if (ch.ref && !process.env.NIRNSIDE_UPDATE_REF) fallbackRef = ch.ref;
    } catch {
      /* ignore */
    }
  }
  const git = existsSync(join(process.cwd(), ".git"));

  let sha: string | null = null;
  let at: string | null = null;
  let source: UpdateInfo["source"] = git ? "git" : "unknown";
  let ref = git ? "this git branch" : fallbackRef;

  const file = join(process.cwd(), ".nirnside-revision");
  if (existsSync(file)) {
    try {
      const parsed = JSON.parse(readFileSync(file, "utf8")) as {
        sha?: string;
        at?: string;
        source?: UpdateInfo["source"];
        ref?: string;
        repo?: string;
      };
      sha = parsed.sha ?? null;
      at = parsed.at ?? null;
      if (parsed.source) source = parsed.source;
      if (parsed.ref) ref = parsed.ref;
    } catch {
      /* ignore */
    }
  }

  return { repo, ref, source, sha, at, skipped, store };
}
