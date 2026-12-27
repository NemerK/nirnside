"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Settings2 } from "lucide-react";
import { Modal } from "@/components/modal";
import { HaveMark } from "@/components/have";

/**
 * The gear on a character's Skills page: when is a skill line ticked?
 * (owner, 27 December 2026: a settings button there, the default being the
 * skills alone and the second choice counting the plan in.) It is Setup's
 * `planTicks` preference (`lib/prefs/list.ts`), set from where it shows;
 * the rule itself is `lib/skills/complete.ts`.
 */
const CHOICES = [
  {
    on: false,
    title: "Its skills are maxed",
    text: "A line is ticked when every active skill and both of its morphs are at rank IV. Passives, the line's own rank and the plan are not counted.",
  },
  {
    on: true,
    title: "Count my plan in",
    text: "A planned line is ticked at its planned rank: the extra rank if you set one, otherwise the mandatory one. A line with no plan is ticked at its last rank with every active skill and morph maxed.",
  },
] as const;

export function LineTickSetting({ planTicks }: { planTicks: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(planTicks);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function choose(next: boolean) {
    if (busy || next === on) return;
    setBusy(true);
    setFailed(false);
    const before = on;
    setOn(next);
    try {
      const res = await fetch("/api/preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planTicks: next }),
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      setOn(before);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOn(planTicks);
          setOpen(true);
        }}
        title="When is a skill line ticked?"
        aria-label="When is a skill line ticked?"
        className="flex h-full items-center justify-center rounded-md px-1.5 text-fg-muted hover:bg-surface hover:text-fg"
      >
        <Settings2 className="h-3.5 w-3.5" aria-hidden />
      </button>
      {open ? (
        <Modal title="When is a skill line ticked?" onClose={() => setOpen(false)} maxWidthClass="max-w-md">
          <div className="px-5 py-4">
            <p className="mb-3 flex items-center gap-2 text-sm text-fg-muted">
              <HaveMark state="all" size={14} title="Ticked" />
              <span>The green check after a line&apos;s rank, here and on the roster&apos;s Skill lines grid.</span>
            </p>
            <div role="radiogroup" aria-label="When is a skill line ticked?" className="space-y-2">
              {CHOICES.map((c) => {
                const picked = on === c.on;
                return (
                  <button
                    key={String(c.on)}
                    type="button"
                    role="radio"
                    aria-checked={picked}
                    disabled={busy}
                    onClick={() => choose(c.on)}
                    className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left disabled:opacity-70 ${
                      picked ? "border-accent/60 bg-accent-soft" : "border-border hover:bg-surface-2"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${picked ? "border-accent" : "border-border-strong"}`}
                      aria-hidden
                    >
                      {picked ? <span className="h-2 w-2 rounded-full bg-accent" /> : null}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-fg">
                        {c.title}
                        {c.on ? null : <span className="ml-1.5 text-xs font-normal text-fg-subtle">as it is until you choose</span>}
                      </span>
                      <span className="mt-0.5 block text-xs text-fg-muted">{c.text}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {failed ? <p className="mt-3 text-xs text-danger">That was not saved. Try again.</p> : null}
            <p className="mt-3 text-xs text-fg-subtle">
              For every character, on this computer.{" "}
              <a href="/setup?s=skills#planTicks" className="underline underline-offset-2 hover:text-fg">
                All settings
              </a>
            </p>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
