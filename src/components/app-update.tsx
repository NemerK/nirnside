"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { ArrowDownToLine } from "lucide-react";
import { NirnsideMark } from "./nirnside-mark";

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
  start: () => void;
  back: () => void;
}

/**
 * While the window is open, ask the local server if GitHub has a newer
 * revision. Update switches this same window to a loading screen; the
 * launcher (or the detached restarter) replaces the server, and the screen
 * reloads once a new process answers.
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
  const [percent, setPercent] = useState(8);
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
              if (typeof launcher.percent === "number") setPercent(launcher.percent);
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
          window.location.reload();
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
    setPercent(8);
    try {
      const res = await fetch("/api/update", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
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
    start: () => void onUpdate(),
    back: () => {
      setWatching(false);
      setPhase("idle");
      setError(null);
    },
  };
}

/** The whole window while an update downloads and the app restarts. */
function UpdateScreen({ update }: { update: AppUpdateState }) {
  const { error, step, detail, percent } = update;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg px-6" role="status" aria-live="polite">
      <div className="w-full max-w-md text-center">
        <NirnsideMark className="mx-auto h-14 w-14" />
        <h1 className="mt-5 text-xl font-semibold text-fg">{error ? "Update did not finish" : step}</h1>
        <p className="mt-2 text-sm leading-relaxed text-fg-muted">{error || detail}</p>
        {!error && (
          <div className="mt-6 h-2 overflow-hidden rounded-full border border-border bg-bg-elev" aria-hidden>
            <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${Math.max(4, Math.min(100, percent))}%` }} />
          </div>
        )}
        {error ? (
          <button type="button" onClick={update.back} className="mt-6 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-fg hover:brightness-110">
            Back to Nirnside
          </button>
        ) : (
          <p className="mt-4 text-xs text-fg-subtle">Your account stays on this PC. Nothing is uploaded.</p>
        )}
      </div>
    </div>
  );
}

/** Atlas: a bar across the top of the window when an update is ready. */
export function AppUpdate() {
  const update = useAppUpdate();
  const { status } = update;
  if (update.phase === "updating") return <UpdateScreen update={update} />;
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
 * Party, Orrery and Lorebook: a green button in the frame, there only
 * while an update is ready (green is "ready" in every look). `className`
 * gives it the frame's shape; `labelClassName` lets a narrow rail keep
 * only the arrow.
 */
export function UpdateButton({ className = "rounded-full", labelClassName = "" }: { className?: string; labelClassName?: string }) {
  const update = useAppUpdate();
  const { status } = update;
  // The frames blur what is behind them, which would pin a fixed screen inside the frame: draw it on the body.
  if (update.phase === "updating") return createPortal(<UpdateScreen update={update} />, document.body);
  if (!status?.available) return null;
  const what = `A Nirnside update is ready${status.label ? ` (${status.label})` : ""}. It installs in this window; your account stays on this PC.`;
  return (
    <button type="button" onClick={update.start} title={what} aria-label="Update Nirnside: an update is ready" className={`update-button ${className}`}>
      <ArrowDownToLine className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} aria-hidden />
      <span className={labelClassName}>Update</span>
    </button>
  );
}
