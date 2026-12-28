"use client";

import { useEffect, useState } from "react";
import { Moon, Sun, SunMoon } from "lucide-react";
import { AETHER_MODE_COOKIE, AETHER_MODES, type AetherMode } from "@/lib/aether/mode";

const ICON = { light: Sun, auto: SunMoon, dark: Moon } as const;
const LABEL: Record<AetherMode, string> = { light: "Light", auto: "Auto", dark: "Dark" };
const TITLE: Record<AetherMode, string> = {
  light: "Light: a pale sky",
  auto: "Follow this computer's light or dark setting",
  dark: "Dark: the night",
};

export function applyAetherMode(mode: AetherMode) {
  const dark = mode === "dark" || (mode === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.mode = dark ? "dark" : "light";
}

/** Keep the choice for the server to draw next time (400 days, the longest a browser allows). */
export function rememberAetherMode(mode: AetherMode) {
  document.cookie = `${AETHER_MODE_COOKIE}=${mode}; path=/; max-age=${400 * 24 * 60 * 60}; samesite=lax`;
}

/** Light, dark, or whatever the computer is set to: three small keys in the menu bar. */
export function AetherModeSwitch({ initial }: { initial: AetherMode }) {
  const [mode, setMode] = useState<AetherMode>(initial);

  // On "auto", follow the computer when its setting changes (at dusk, say).
  useEffect(() => {
    if (mode !== "auto") return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => applyAetherMode("auto");
    follow();
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, [mode]);

  const choose = (next: AetherMode) => {
    setMode(next);
    applyAetherMode(next);
    rememberAetherMode(next);
  };

  return (
    <div className="aether-switch" role="group" aria-label="Light or dark">
      {AETHER_MODES.map((m) => {
        const Icon = ICON[m];
        return (
          <button key={m} type="button" aria-pressed={mode === m} title={TITLE[m]} onClick={() => choose(m)}>
            <Icon className="h-3.5 w-3.5" aria-hidden />
            <span className="sr-only">{LABEL[m]}</span>
          </button>
        );
      })}
    </div>
  );
}
