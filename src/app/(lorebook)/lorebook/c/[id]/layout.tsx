import { carriedAmount } from "@/lib/game/currencies";
import { Droplet, Moon } from "lucide-react";
import { CharacterTabs } from "@/components/lorebook/character-tabs";
import { Banner } from "@/components/lorebook/ui";
import { getCharacter } from "@/lib/db/queries";
import { classColor } from "@/lib/classes";
import { ALLIANCE_ACCENT, formatNumber } from "@/lib/format";
import { Ago } from "@/components/live-time";
import { vampireWords } from "@/lib/game/curses";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Every character page: their arms and name, their figures, then their pages as tabs. */
export default async function LorebookCharacterLayout({ children, params }: LayoutProps<"/lorebook/c/[id]">) {
  const { id: raw } = await params;
  const id = decodeURIComponent(raw);
  const c = safe(() => getCharacter(id), null);
  const figure = (label: string, value: string, tone = "text-fg") => (
    <div className="text-right">
      <dd className={`font-display text-[26px] leading-none ${tone}`}>{value}</dd>
      <dt className="mt-1 text-[12.5px] text-fg-subtle">{label}</dt>
    </div>
  );
  return (
    <div>
      {c ? (
        <header className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div className="flex min-w-0 items-center gap-4">
            <Banner alliance={c.alliance} className={c.class} size={50} unknown={c.lastSeen == null} />
            <div className="min-w-0">
              <h1 className="font-display text-[34px] uppercase leading-[1.1] text-fg">{c.name}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[15px] text-fg-muted">
                <span>
                  {c.race} <span style={{ color: classColor(c.class) }}>{c.class}</span>
                  {" of the "}
                  <span style={{ color: ALLIANCE_ACCENT[c.alliance] }}>{c.alliance}</span>
                </span>
                {c.vampire.isVampire ? (
                  <span className="inline-flex items-center gap-1 text-[14px]" title="As of this character's last save">
                    · <Droplet className="h-3 w-3 text-danger" aria-hidden /> {vampireWords(c.vampire.stage)}
                  </span>
                ) : null}
                {c.werewolf.isWerewolf ? (
                  <span className="inline-flex items-center gap-1 text-[14px]">
                    · <Moon className="h-3 w-3 text-info" aria-hidden /> Werewolf
                  </span>
                ) : null}
                <span className="text-fg-subtle">· {c.lastSeen != null ? <>saved <Ago at={c.lastSeen} /></> : "not saved yet"}</span>
              </p>
            </div>
          </div>
          <dl className="flex flex-wrap gap-x-8 gap-y-2">
            {c.level >= 50 ? figure("Champion Points", formatNumber(c.championPoints)) : figure("level", String(c.level))}
            {c.lastSeen != null ? figure("gold", formatNumber(c.gold ?? 0), "text-gold") : null}
            {c.lastSeen != null && (c.alliancePoints ?? 0) > 0 ? figure("Alliance Points", formatNumber(c.alliancePoints ?? 0)) : null}
            {(carriedAmount(c, "writVouchers") ?? 0) > 0 ? figure("Writ Vouchers", formatNumber(carriedAmount(c, "writVouchers") ?? 0)) : null}
          </dl>
        </header>
      ) : null}
      {c ? <CharacterTabs id={id} /> : null}
      {children}
    </div>
  );
}
