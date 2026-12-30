import { carriedAmount } from "@/lib/game/currencies";
import { Droplet, Moon } from "lucide-react";
import { Constellation } from "@/components/orrery/constellation";
import { Figure, Ring } from "@/components/orrery/ui";
import { getCharacter } from "@/lib/db/queries";
import { classColor } from "@/lib/classes";
import { ALLIANCE_ACCENT, formatNumber } from "@/lib/format";
import { constellationColor } from "@/lib/ui/game-colors";
import { Ago } from "@/components/live-time";
import { vampireWords } from "@/lib/game/curses";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Every character page: the roster as a constellation, who this is, their figures and Champion ring, then the page. */
export default async function OrreryCharacterLayout({ children, params }: LayoutProps<"/orrery/c/[id]">) {
  const { id: raw } = await params;
  const id = decodeURIComponent(raw);
  const c = safe(() => getCharacter(id), null);
  const color = classColor(c?.class ?? "") ?? "var(--fg-muted)";
  const disciplines = (c?.champion ?? []).map((d) => ({
    value: d.stars.reduce((n, s) => n + (s.points ?? 0), 0),
    color: constellationColor(d.name) ?? "var(--meter)",
    title: `${d.name}: ${d.stars.reduce((n, s) => n + (s.points ?? 0), 0)} points`,
  }));

  return (
    <div>
      <Constellation id={id} />
      {c ? (
        <header className="relative mb-6 flex flex-wrap items-center justify-between gap-x-10 gap-y-4">
          <span
            className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full opacity-30 blur-2xl"
            style={{ background: `radial-gradient(circle, ${color}, transparent 70%)` }}
            aria-hidden
          />
          <div className="relative min-w-0">
            <h1 className="font-display text-[46px] leading-[1.02] text-fg">{c.name}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[14.5px] text-fg-muted">
              <span>
                {c.race} <span style={{ color }}>{c.class}</span>
                {" · "}
                <span style={{ color: ALLIANCE_ACCENT[c.alliance] }}>{c.alliance}</span>
              </span>
              {c.vampire.isVampire ? (
                <span className="inline-flex items-center gap-1 text-[13px]" title="As of this character's last save">
                  · <Droplet className="h-3 w-3 text-danger" aria-hidden /> {vampireWords(c.vampire.stage)}
                </span>
              ) : null}
              {c.werewolf.isWerewolf ? (
                <span className="inline-flex items-center gap-1 text-[13px]">
                  · <Moon className="h-3 w-3 text-info" aria-hidden /> Werewolf
                </span>
              ) : null}
              <span className="text-fg-subtle">· {c.lastSeen != null ? <>saved <Ago at={c.lastSeen} /></> : "not saved yet"}</span>
            </p>
          </div>
          <div className="relative flex flex-wrap items-center gap-8">
            {c.level >= 50 && disciplines.length > 0 ? (
              <Ring parts={disciplines} size={92} stroke={7} label="Champion Points by discipline">
                <span>
                  <span className="orrery-figure block text-[20px] leading-none text-fg">{formatNumber(c.championPoints)}</span>
                  <span className="text-[10.5px] text-fg-subtle">CP</span>
                </span>
              </Ring>
            ) : (
              <Figure label={c.level >= 50 ? "Champion Points" : "level"} value={c.level >= 50 ? formatNumber(c.championPoints) : c.level} size={32} />
            )}
            {c.lastSeen != null ? <Figure label="gold" value={formatNumber(c.gold ?? 0)} tone="text-gold" size={32} /> : null}
            {c.lastSeen != null && (c.alliancePoints ?? 0) > 0 ? <Figure label="Alliance Points" value={formatNumber(c.alliancePoints ?? 0)} size={32} /> : null}
            {(carriedAmount(c, "writVouchers") ?? 0) > 0 ? <Figure label="Writ Vouchers" value={formatNumber(carriedAmount(c, "writVouchers") ?? 0)} size={32} /> : null}
          </div>
        </header>
      ) : null}
      {children}
    </div>
  );
}
