"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * In Data health: puts a kept copy of the save back over the save file
 * (api/save/restore). Two clicks, because the game has to be closed first
 * and only the player knows whether it is.
 */
export function RestoreSave({ which }: { which: "latest" | "fuller" }) {
  const router = useRouter();
  const [step, setStep] = useState<"idle" | "ask" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function restore() {
    setStep("busy");
    setError(null);
    try {
      const res = await fetch("/api/save/restore", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ which }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!json.ok) {
        setError(json.error ?? "Could not put the save back.");
        setStep("idle");
        return;
      }
      setStep("done");
      router.refresh();
    } catch {
      setError("Could not reach Nirnside.");
      setStep("idle");
    }
  }

  if (step === "done") return <p className="mt-2 text-[13px] text-ok">Put back. Nirnside is reading it now.</p>;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px]">
      {step === "ask" || step === "busy" ? (
        <>
          <span className="text-fg">Is the game closed?</span>
          <button
            type="button"
            disabled={step === "busy"}
            onClick={restore}
            className="rounded-md border border-border bg-surface-2 px-2.5 py-1 font-medium text-fg hover:border-accent disabled:opacity-60"
          >
            {step === "busy" ? "Putting it back…" : "It is closed, put it back"}
          </button>
          <button type="button" disabled={step === "busy"} onClick={() => setStep("idle")} className="px-1 text-fg-muted hover:text-fg">
            Not now
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => setStep("ask")}
          className="rounded-md border border-border bg-surface-2 px-2.5 py-1 font-medium text-fg hover:border-accent"
        >
          Put the kept save back
        </button>
      )}
      {error ? <span className="basis-full text-danger">{error}</span> : null}
    </div>
  );
}
