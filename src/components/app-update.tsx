"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { ArrowDownToLine } from "lucide-react";
import { markUpdating, pageDrawn } from "@/lib/ui/updating";
import { UPDATE_LEAVE_MS, UpdateScreen } from "./update-screen";

interface UpdateStatus {
  available: boolean;
  label: string;
  launcherUrl: string | null;
  bootedAt: number;
}

interface LauncherState {
  phase?: string;
  step?: string;
  detail?: string;
  percent?: number;
  error?: string;
}

interface Health {
  ok?: boolean;
  bootedAt?: number;
}

const POLL_MS = 60_000;
/** GitHub is asked afresh at most this often from one window. */
const FRESH_GAP_MS = 5 * 60_000;
let lastFreshAsk = 0;

interface AppUpdateState {
  status: UpdateStatus | null;
  phase: "idle" | "updating";
  error: string | null;
  step: string;
  detail: string;
  percent: number;
  /** The launcher is reporting how far the update has come; without it no figure is shown. */
  measured: boolean;
  /** The new version has answered: the screen takes its way out, then the window reloads. */
  ready: boolean;
  start: () => void;
  back: () => void;
}

/**
 * While the window is open, ask the local server if GitHub has a newer
 * revision. Update switches this same window to a loading screen; the
 * launcher (or the detached restarter) replaces the server, and the screen
 * reloads once a new process answers and has drawn this page once.
 *
 * The server is asked whether its start is over (`/api/ready`), and then the
 * page itself is asked for, both behind the screen, because a server that
 * has only just started is still reading the last save and has loaded no
 * page's code: reloading on its first sign of life left the window on the
 * screen's last frame, an empty sky, for as long as that took (owner,
 * 28 December 2026: "kinda blank … until I restart Nirnside").
 *
 * Every look offers it: Atlas as a bar across the top (`AppUpdate`), the
 * others as a button in their frame (`UpdateButton`).
 */
function useAppUpdate(): AppUpdateState {
  const path = usePathname();
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  const [phase, setPhase] = useState<"idle" | "updating">("idle");
  const [watching, setWatching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState("Updating Nirnside");
  const [detail, setDetail] = useState("Downloading the latest version. This window reloads when it is ready.");
  const [percent, setPercent] = useState(0);
  const [measured, setMeasured] = useState(false);
  const [ready, setReady] = useState(false);
  const boot = useRef<number | null>(null);

  useEffect(() => {
    if (phase === "updating") return;
    let timer = 0;
    const load = async (fresh: boolean) => {
      try {
        const res = await fetch(fresh ? "/api/update?fresh=1" : "/api/update", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as UpdateStatus;
        if (boot.current == null && data.bootedAt) boot.current = data.bootedAt;
        setStatus(data);
      } catch {
        /* Offline or restarting. The last answer stays put. */
      }
    };
    // GitHub is asked afresh when the window opens and when it is come back to,
    // never for every page: moving between pages takes the server's last answer.
    // (It used to ask GitHub again on every click.)
    const ask = () => {
      const fresh = Date.now() - lastFreshAsk > FRESH_GAP_MS;
      if (fresh) lastFreshAsk = Date.now();
      void load(fresh);
    };
    ask();
    const onVisible = () => {
      if (document.visibilityState === "visible") ask();
    };
    document.addEventListener("visibilitychange", onVisible);
    timer = window.setInterval(() => void load(false), POLL_MS);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [phase, path]);

  useEffect(() => {
    if (!watching || error) return;
    let stop = false;
    const started = Date.now();
    const launcherUrl = status?.launcherUrl ?? null;

    const tick = async () => {
      while (!stop) {
        if (launcherUrl) {
          try {
            const res = await fetch(`${launcherUrl}/api/state`, { cache: "no-store" });
            if (res.ok) {
              const launcher = (await res.json()) as LauncherState;
              if (launcher.step) setStep(launcher.step);
              if (launcher.detail) setDetail(launcher.detail);
              if (typeof launcher.percent === "number") {
                setPercent(launcher.percent);
                setMeasured(true);
              }
              if (launcher.phase === "error") {
                setError(launcher.error || "The update did not finish.");
                return;
              }
            }
          } catch {
            /* Progress is optional. Reloading depends on the app answering again. */
          }
        }

        let health: Health | null = null;
        try {
          const res = await fetch("/api/health", { cache: "no-store" });
          if (res.ok) health = (await res.json()) as Health;
        } catch {
          health = null;
        }

        if (health?.ok && health.bootedAt && boot.current != null && health.bootedAt !== boot.current) {
          // The new version answers. Its first page takes the longest it ever will, so that wait is spent here, with the screen up.
          setStep("Starting the new version");
          setDetail("It is reading your last save and drawing this page.");
          setPercent(100);
          // First the server's own word that its start is over (it reads the save a moment after it first answers), then this very page.
          await pageDrawn("/api/ready");
          if (stop) return;
          await pageDrawn(window.location.href);
          if (stop) return;
          // The page has come once. The screen takes its way out (a second, none with reduced motion), then the window reloads.
          setReady(true);
          const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          window.setTimeout(() => window.location.reload(), still ? 0 : UPDATE_LEAVE_MS);
          return;
        }
        if (health?.ok && health.bootedAt && boot.current == null) boot.current = health.bootedAt;

        const age = Date.now() - started;
        if (health?.ok && health.bootedAt === boot.current && age > 45_000) {
          setError("The update did not restart Nirnside. Start it from the shortcut to try again.");
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
    };

    void tick();
    return () => {
      stop = true;
    };
  }, [watching, error, status?.launcherUrl]);

  async function onUpdate() {
    setError(null);
    setPhase("updating");
    setStep("Updating Nirnside");
    setDetail("Downloading the latest version. This window reloads when it is ready.");
    setPercent(0);
    setMeasured(false);
    setReady(false);
    // From here the server goes away and comes back: nothing else may ask it to draw this page meanwhile.
    markUpdating(true);
    try {
      const res = await fetch("/api/update", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        markUpdating(false);
        setError(data.error || "Could not start the update.");
        return;
      }
    } catch {
      /* The server may already be exiting. Keep the loading screen up. */
    }
    setWatching(true);
  }

  return {
    status,
    phase,
    error,
    step,
    detail,
    percent,
    measured,
    ready,
    start: () => void onUpdate(),
    back: () => {
      markUpdating(false);
      setWatching(false);
      setPhase("idle");
      setError(null);
    },
  };
}

/** The whole window while an update downloads and the app restarts: the launcher's picture (`update-screen.tsx`). */
function Updating({ update }: { update: AppUpdateState }) {
  return (
    <UpdateScreen step={update.step} detail={update.detail} percent={update.percent} measured={update.measured} ready={update.ready} error={update.error} onBack={update.back} />
  );
}

/** Atlas: a bar across the top of the window when an update is ready. */
export function AppUpdate() {
  const update = useAppUpdate();
  const { status } = update;
  if (update.phase === "updating") return <Updating update={update} />;
  if (!status?.available) return null;

  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-b border-accent/40 bg-accent-soft px-4 py-2.5 text-sm">
      <p className="min-w-0 text-fg">
        A Nirnside update is ready
        {status.label ? <span className="text-fg-subtle"> · {status.label}</span> : null}
      </p>
      <button type="button" onClick={update.start} className="shrink-0 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-accent-fg hover:brightness-110">
        Update
      </button>
    </div>
  );
}

/**
 * Settings → Updates: says where this copy stands, and offers the update
 * when one is ready. The same check and the same screen as everywhere.
 */
export function UpdateStatus({ className = "" }: { className?: string }) {
  const update = useAppUpdate();
  const { status } = update;
  if (update.phase === "updating") return createPortal(<Updating update={update} />, document.body);
  if (!status) return <span className={className}>Checking…</span>;
  if (!status.available) return <span className={className}>You have the newest version.</span>;
  return (
    <button type="button" onClick={update.start} className={`update-button rounded-full ${className}`} aria-label="Update Nirnside: an update is ready">
      <ArrowDownToLine className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} aria-hidden />
      <span>Update{status.label ? ` to ${status.label}` : ""}</span>
    </button>
  );
}

/**
 * Party, Orrery and Lorebook: a green button in the frame, there only
 * while an update is ready (green is "ready" in every look). `className`
 * gives it the frame's shape; `labelClassName` lets a narrow rail keep
 * only the arrow.
 */
export function UpdateButton({ className = "rounded-full", labelClassName = "" }: { className?: string; labelClassName?: string }) {
  const update = useAppUpdate();
  const { status } = update;
  // The frames blur what is behind them, which would pin a fixed screen inside the frame: draw it on the body.
  if (update.phase === "updating") return createPortal(<Updating update={update} />, document.body);
  if (!status?.available) return null;
  const what = `A Nirnside update is ready${status.label ? ` (${status.label})` : ""}. It installs in this window; your account stays on this PC.`;
  return (
    <button type="button" onClick={update.start} title={what} aria-label="Update Nirnside: an update is ready" className={`update-button ${className}`}>
      <ArrowDownToLine className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} aria-hidden />
      <span className={labelClassName}>Update</span>
    </button>
  );
}
