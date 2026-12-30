import type { NextConfig } from "next";
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { pruneStale } from "./scripts/prune-stale.mjs";

// Installed copies (the Windows app, ZIP downloads) have no .git folder.
// They only ever need a working build: type errors are caught by CI and on
// developer machines, never on a player's PC.
const playerInstall = !existsSync(join(process.cwd(), ".git"));

// ZIP/exe installs update by copying files over the old folder, so a file a
// release moved stays behind and breaks the build with duplicate routes.
// The build loads this config fresh from disk right after an update, so the
// cleanup runs before Next looks for pages. It only removes known leftovers.
try {
  const removed = pruneStale(process.cwd());
  if (removed.length > 0) console.log(`[nirnside] removed ${removed.length} leftover file(s) from an older version.`);
} catch {
  /* never block a build on cleanup */
}

// Dev-server caches (.next/dev) are never used by `next start`, and their
// generated route types from an older version break the type check. Players
// never run the dev server, so drop them on installed copies.
if (playerInstall) {
  try {
    rmSync(join(process.cwd(), ".next", "dev"), { recursive: true, force: true });
  } catch {
    /* best effort */
  }
}

const nextConfig: NextConfig = {
  // better-sqlite3 is a native module; keep it out of the bundler.
  // Release builds (scripts/make-bundle.mjs) produce a self-contained server
  // that the Windows app downloads and runs as is: no build on players' PCs.
  output: process.env.NIRNSIDE_BUNDLE === "1" ? "standalone" : undefined,
  // No next/image in the app, so the image library never needs to ship.
  outputFileTracingExcludes: { "*": ["node_modules/@img/**", "node_modules/sharp/**"] },
  serverExternalPackages: ["better-sqlite3"],
  // The browser is on the same computer: squeezing a page before sending it
  // only costs time (some pages are megabytes), it saves no journey.
  compress: false,
  // Earlier addresses, so bookmarks and open tabs keep working.
  async redirects() {
    const to = (source: string, destination: string) => ({ source, destination, permanent: false });
    return [
      // The front door: the launcher opens "/", which is Atlas's home. Someone
      // whose look is another one is sent to it before anything is drawn. The
      // cookie is set whenever a look is remembered (src/app/api/look); its
      // name and the looks are src/lib/looks.ts's, which a test holds to this.
      {
        source: "/",
        has: [{ type: "cookie" as const, key: "nirnside-look", value: "(?<look>aether|aspect|inkwash|lorebook|metro|orrery|party|prism|pulsar)" }],
        destination: "/:look",
        permanent: false,
      },
      to("/party/account", "/party"),
      to("/party/vault", "/party"),
      to("/party/:area(account|vault)/inventory", "/party/inventory"),
      to("/party/:area(account|vault)/sets", "/party/collections"),
      to("/party/:area(account|vault)/styles", "/party/collections?tab=styles"),
      to("/party/:area(account|vault)/houses", "/party/collections?tab=houses"),
      to("/party/:area(account|vault)/achievements", "/party/achievements"),
      to("/party/:area(across|vault)/dailies", "/party/dailies"),
      to("/party/:area(across|vault)/crafting", "/party/knowledge"),
      to("/party/across", "/party/characters?view=skills"),
      to("/party/across/skills", "/party/characters?view=skills"),
      to("/party/compare", "/party/characters?view=skills"),
      to("/party/across/targets", "/party/planner"),
      to("/party/targets", "/party/planner"),
      // The Ledger look was removed (November 2026); its addresses mirrored Party's.
      to("/ledger", "/party"),
      to("/ledger/:path*", "/party/:path*"),
    ];
  },

  // Skip the developer type check on players' machines (see playerInstall).
  typescript: { ignoreBuildErrors: playerInstall },
  // The local app is opened via 127.0.0.1 / localhost in the browser.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // ESO folder search walks the player's Documents tree (outside the repo).
  // That is intentional — do not change the search. This only stops Turbopack
  // from treating those joins as "trace the whole project" and failing the exe.
  turbopack: {
    ignoreIssue: [
      {
        path: "**/src/lib/snapshot/locate.ts",
        title: /Dynamic filesystem access/,
      },
      {
        path: "**/src/lib/setup/**",
        title: /Dynamic filesystem access/,
      },
      {
        path: "**/src/lib/snapshot/auto.ts",
        title: /Dynamic filesystem access/,
      },
    ],
  },
};

export default nextConfig;
