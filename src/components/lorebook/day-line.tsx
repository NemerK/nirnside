import { dialTurn, type OrreryEvent, type OrrerySky } from "@/lib/orrery/events";
import { tradeskillColor } from "@/lib/ui/game-colors";

const DAY = 86_400;

/** The pigment for a moment: verdigris when it waits for you, else by what it is. */
export function momentTone(e: OrreryEvent, ready: boolean): string {
  if (ready) return "var(--ok)";
  if (e.kind === "research") return tradeskillColor(e.craft ?? "") ?? "var(--accent)";
  if (e.kind === "riding") return "var(--info)";
  if (e.kind === "reset") return "var(--bronze-bright)";
  return "var(--fg-subtle)";
}

/**
 * One day ruled as a line, from the reset that opened it to the one that
 * ends it. The part already past is lit in bronze; a tick marks now; each moment
 * still to come today is a lozenge where it will happen, and a link.
 * The same model as Orrery's dial (lib/orrery/events.ts), laid flat.
 */
export function DayLine({ sky }: { sky: OrrerySky }) {
  const now = dialTurn(sky.now, sky) * 100;
  const today = sky.upcoming.filter((e) => e.kind !== "reset" && e.at - sky.now < DAY && e.at <= sky.resetAt);
  return (
    <div>
      <div className="lore-dayline" role="img" aria-label="Today, from reset to reset">
        <div className="lore-dayline-track" />
        <div className="lore-dayline-past" style={{ width: `${now}%` }} />
        {[0, 25, 50, 75, 100].map((p) => (
          <span key={p} className="absolute top-[12px] h-[10px] w-px bg-[var(--border-strong)]" style={{ left: `${p}%` }} />
        ))}
        <span className="absolute top-[7px] h-[20px] w-[2px] -translate-x-1/2 bg-[var(--fg)]" style={{ left: `${now}%` }} title="Now" />
        {today.map((e, i) => {
          const title = `${e.characterName ? `${e.characterName}: ` : ""}${e.label}`;
          const style = { left: `${dialTurn(e.at, sky) * 100}%`, background: momentTone(e, false) };
          const cls = "absolute top-[12px] h-[10px] w-[10px] -translate-x-1/2 rotate-45 border border-[var(--surface)]";
          return e.href ? <a key={i} href={e.href} title={title} aria-label={title} className={cls} style={style} /> : <span key={i} title={title} className={cls} style={style} />;
        })}
      </div>
      <div className="flex justify-between text-[12px] text-fg-subtle">
        <span>reset</span>
        <span>6h</span>
        <span>12h</span>
        <span>18h</span>
        <span>reset</span>
      </div>
    </div>
  );
}
