"use client";

import { useEffect, useState } from "react";
import { Moon, Sun, SunMoon } from "lucide-react";
import { INKWASH_MODE_COOKIE, INKWASH_MODES, type InkwashMode } from "@/lib/inkwash/mode";

const ICON = { light: Sun, auto: SunMoon, dark: Moon } as const;
const LABEL: Record<InkwashMode, string> = { light: "Light", auto: "Auto", dark: "Dark" };
const TITLE: Record<InkwashMode, string> = {
  light: "Dark text on a light page: the easiest to read for most eyes",
  auto: "Follow this computer's light or dark setting",
  dark: "Light text on a dark page: gentler in a dark room and for eyes that glare troubles",
};

export function applyInkwashMode(mode: InkwashMode) {
  const dark = mode === "dark" || (mode === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.mode = dark ? "dark" : "light";
}

/** Keep the choice for the server to draw next time (400 days, the longest a browser allows). */
export function rememberInkwashMode(mode: InkwashMode) {
  document.cookie = `${INKWASH_MODE_COOKIE}=${mode}; path=/; max-age=${400 * 24 * 60 * 60}; samesite=lax`;
}

/**
 * Light, dark, or whatever the computer is set to. The choice is kept in a
 * cookie (lib/inkwash/mode.ts), so the next page is drawn right from the start.
 */
export function ModeSwitch({ initial, compact = false }: { initial: InkwashMode; compact?: boolean }) {
  const [mode, setMode] = useState<InkwashMode>(initial);

  // On "auto", follow the computer when its setting changes (at dusk, say).
  useEffect(() => {
    if (mode !== "auto") return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => applyInkwashMode("auto");
    follow();
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, [mode]);

  const choose = (next: InkwashMode) => {
    setMode(next);
    applyInkwashMode(next);
    rememberInkwashMode(next);
  };

  return (
    <div className="inkwash-switch" role="group" aria-label="Light or dark">
      {INKWASH_MODES.map((m) => {
        const Icon = ICON[m];
        return (
          <button key={m} type="button" aria-pressed={mode === m} title={TITLE[m]} onClick={() => choose(m)}>
            <Icon className="h-3.5 w-3.5" aria-hidden />
            <span className={compact ? "sr-only" : ""}>{LABEL[m]}</span>
          </button>
        );
      })}
    </div>
  );
}
