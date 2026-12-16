"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "./ui";
import { PREFERENCES, type PreferenceId, type Preferences } from "@/lib/prefs/list";

/**
 * Setup → Preferences: how Nirnside behaves, where the player may choose.
 * The choices and their words are listed once, in `lib/prefs/list.ts`.
 */
export function PreferencesPanel({ initial }: { initial: Preferences }) {
  const router = useRouter();
  const [prefs, setPrefs] = useState<Preferences>(initial);
  const [busy, setBusy] = useState(false);

  async function toggle(id: PreferenceId) {
    setBusy(true);
    const before = prefs;
    setPrefs({ ...prefs, [id]: !prefs[id] });
    try {
      const res = await fetch("/api/preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ [id]: !before[id] }),
      });
      if (!res.ok) throw new Error();
      const saved = (await res.json()) as { preferences?: Preferences };
      if (saved.preferences) setPrefs(saved.preferences);
      router.refresh();
    } catch {
      setPrefs(before);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <div className="mb-1 text-sm font-medium text-fg">Preferences</div>
      <p className="mb-4 text-sm text-fg-muted">How Nirnside behaves. A change applies at once, on this computer.</p>
      <ul className="divide-y divide-border">
        {PREFERENCES.map((p) => {
          const on = prefs[p.id];
          return (
            <li key={p.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-fg">{p.label}</div>
                <div className="mt-0.5 text-xs text-fg-subtle">{p.description}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={p.label}
                disabled={busy}
                onClick={() => toggle(p.id)}
                className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors disabled:opacity-60 ${
                  on ? "border-accent/60 bg-accent" : "border-border bg-surface-2"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-4.5 w-4.5 rounded-full bg-bg transition-all ${on ? "left-[1.45rem]" : "left-0.5"}`}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
