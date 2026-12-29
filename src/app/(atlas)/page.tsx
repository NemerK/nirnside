import Link from "next/link";
import { Download, MonitorSmartphone, Users } from "lucide-react";
import { LivingHomeScreen } from "@/components/living-home-screen";
import { getAccount, getAutoSetup } from "@/lib/db/queries";
import { candidatePaths, seesWindowsDocuments } from "@/lib/snapshot/locate";
import { PageHeader, EmptyState } from "@/components/ui";
import { LoadDemoButton } from "@/components/demo-controls";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getPreferredLook } from "@/lib/db/look";
import { DEFAULT_LOOK, LOOK_COOKIE, isLookId, lookFrontDoor } from "@/lib/looks";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const account = safe(() => getAccount());
  const autoSetup = safe(() => getAutoSetup());
  if (!account)
    return (
      <Onboarding
        setup={autoSetup}
        scanned={safe(() => candidatePaths()) ?? []}
        onGamingPc={process.platform === "win32" || process.platform === "darwin" || seesWindowsDocuments()}
      />
    );

  // This address is the front door: the launcher opens it. Someone whose look is not Atlas goes on to theirs.
  // next.config.ts does this from the look's cookie before anything is drawn; this is for a browser without it.
  // Somebody who has never chosen a look opens in the default one. Atlas chosen is a choice too: its cookie or
  // the database's answer keeps them here.
  const cookie = (await cookies()).get(LOOK_COOKIE)?.value;
  const chosen = (isLookId(cookie) ? cookie : null) ?? safe(() => getPreferredLook()) ?? null;
  const theirs = lookFrontDoor(chosen ?? DEFAULT_LOOK);
  if (theirs) redirect(theirs);

  return <LivingHomeScreen />;
}

// Link straight at the .exe so a click downloads it — GitHub hides release
// files under a collapsed "Assets" section that people miss.
const EXE_DOWNLOAD_URL = "https://github.com/NemerK/nirnside/releases/latest/download/Nirnside.exe";
const RELEASES_URL = "https://github.com/NemerK/nirnside/releases/latest";

function Onboarding({
  setup,
  scanned,
  onGamingPc,
}: {
  setup: ReturnType<typeof getAutoSetup>;
  scanned: string[];
  onGamingPc: boolean;
}) {
  const foundEso = (setup?.addOnsDirs.length ?? 0) > 0;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Welcome to Nirnside"
        subtitle="Your Elder Scrolls Online account, viewable outside the game — and entirely on your own machine."
      />
      {foundEso ? (
        <EmptyState title="Addon installed — waiting for your first snapshot" icon={<Users className="h-8 w-8" />}>
          <p className="mb-4">
            Nirnside found your ESO install and set up its addon in{" "}
            <code className="rounded bg-surface-2 px-1">{setup!.addOnsDirs.length}</code> AddOns folder(s) automatically.
            One click left:
          </p>
          <ol className="mx-auto max-w-md list-decimal space-y-2 text-left text-fg">
            <li>
              In game, open <span className="font-medium">AddOns</span> and enable{" "}
              <span className="font-medium">Nirnside Snapshot</span>.
            </li>
            <li>
              Log a character out, or type <code className="rounded bg-surface-2 px-1">/reloadui</code>. Zoning and
              instances do not snapshot. Optional: <code className="rounded bg-surface-2 px-1">/nirnside</code> or the{" "}
              <span className="font-medium">Save Nirnside snapshot</span> keybind, then log out to write it.
            </li>
            <li>Your account appears here within seconds, and refreshes on every logout after that.</li>
          </ol>
          <p className="mt-4">
            <Link href="/setup" className="text-accent hover:underline">
              Change ESO folder or see setup details
            </Link>
          </p>
        </EmptyState>
      ) : onGamingPc ? (
        <EmptyState title="Almost there — point Nirnside at your ESO folder" icon={<Users className="h-8 w-8" />}>
          <p className="mb-4">
            Nirnside checks your Documents automatically, including OneDrive. It didn&apos;t spot ESO here — it may be on
            another drive or an unusual path. Choose your{" "}
            <code className="rounded bg-surface-2 px-1">Elder Scrolls Online</code> folder once and you&apos;re done.
            Nothing is uploaded.
          </p>
          <Link
            href="/setup"
            className="inline-flex items-center gap-2 rounded-lg border border-accent/40 bg-accent-soft px-4 py-2 text-sm font-medium text-accent hover:bg-accent hover:text-accent-fg"
          >
            <MonitorSmartphone className="h-4 w-4" />
            Open Settings
          </Link>
        </EmptyState>
      ) : (
        <EmptyState title="Run Nirnside on the PC where you play ESO" icon={<MonitorSmartphone className="h-8 w-8" />}>
          <p className="mb-4">
            Nirnside reads the files ESO saves on your gaming PC, so it runs on that same computer — no accounts, no
            servers, nothing uploaded. This copy looks like it&apos;s on a different machine, so it can&apos;t see your
            game folder.
          </p>
          <p className="mb-4 font-medium text-fg">On your Windows gaming PC:</p>
          <ol className="mx-auto mb-5 max-w-md list-decimal space-y-2 text-left text-fg">
            <li>
              Download <span className="font-medium">Nirnside.exe</span> and double-click it. No Node, Visual Studio, or
              Python — a browser tab opens on its own.
            </li>
            <li>
              It finds your account automatically. In ESO, enable{" "}
              <span className="font-medium">Nirnside Snapshot</span> and log out once.
            </li>
          </ol>
          <a
            href={EXE_DOWNLOAD_URL}
            className="inline-flex items-center gap-2 rounded-lg border border-accent/40 bg-accent-soft px-4 py-2 text-sm font-medium text-accent hover:bg-accent hover:text-accent-fg"
          >
            <Download className="h-4 w-4" />
            Download Nirnside.exe (Windows)
          </a>
          <p className="mt-3 text-xs text-fg-subtle">
            Downloads the app directly. For the zip, macOS/Linux, or all files, see{" "}
            <a href={RELEASES_URL} target="_blank" rel="noreferrer" className="text-accent hover:underline">
              all downloads
            </a>
            .
          </p>
          <p className="mt-4 text-sm text-fg-muted">
            Already on your gaming PC?{" "}
            <Link href="/setup" className="text-accent hover:underline">
              Point it at your ESO folder
            </Link>
            .
          </p>
        </EmptyState>
      )}

      <div className="mt-5 flex flex-col items-center gap-2">
        <LoadDemoButton />
        <p className="text-xs text-fg-subtle">
          Just want a look around? Loads a clearly-labelled sample account you can remove anytime.
        </p>
      </div>

      <details className="mt-8 rounded-xl border border-border bg-surface/60 p-4 text-sm">
        <summary className="cursor-pointer text-fg-muted">Where Nirnside looked ({scanned.length} locations)</summary>
        <p className="mt-3 text-xs text-fg-subtle">
          Nirnside checks these automatically (including OneDrive-redirected Documents). If your files live somewhere
          unusual, pick the folder in{" "}
          <Link href="/setup" className="text-accent hover:underline">
            Setup
          </Link>
          .
        </p>
        {setup?.addOnsDirs.length ? (
          <div className="mt-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">AddOns folders found</div>
            <ul className="mt-1 space-y-0.5">
              {setup.addOnsDirs.map((d) => (
                <li key={d} className="font-mono text-xs text-fg">
                  {d}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="mt-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">Snapshot paths checked</div>
          <ul className="mt-1 space-y-0.5">
            {scanned.map((p) => (
              <li key={p} className="font-mono text-xs text-fg-muted">
                {p}
              </li>
            ))}
          </ul>
        </div>
      </details>
    </div>
  );
}

function safe<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}
