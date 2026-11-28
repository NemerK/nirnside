import { Droplet, Moon } from "lucide-react";
import { CharacterTabs, RosterRail } from "@/components/ledger/roster-rail";
import { ink } from "@/components/ledger/ui";
import { getCharacter } from "@/lib/db/queries";
import { classColor } from "@/lib/classes";
import { ALLIANCE_ACCENT, formatNumber, timeAgo } from "@/lib/format";
import { CHARACTER_SECTIONS } from "@/lib/party/sections";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Every character page: the roster beside, then who this is, their figures, and their pages as tabs. */
export default async function LedgerCharacterLayout({ children, params }: LayoutProps<"/ledger/c/[id]">) {
  const { id: raw } = await params;
  const id = decodeURIComponent(raw);
  const c = safe(() => getCharacter(id), null);
  const figure = (label: string, value: string, tone = "text-fg") => (
    <div className="text-right">
      <dt className="text-[12px] text-fg-subtle">{label}</dt>
      <dd className={`text-[20px] leading-tight tabular-nums ${tone}`}>{value}</dd>
    </div>
  );

  return (
    <div className="flex gap-6">
      <RosterRail id={id} />
      <div className="min-w-0 flex-1">
        {c ? (
          <header className="mb-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <div className="min-w-0">
              <h1 className="font-display text-[30px] leading-[1.15] text-fg">{c.name}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[14px] text-fg-muted">
                <span>
                  {c.race} <span style={{ color: ink(classColor(c.class)) }}>{c.class}</span>
                  {" · "}
                  <span style={{ color: ink(ALLIANCE_ACCENT[c.alliance]) }}>{c.alliance}</span>
                </span>
                {c.vampire.isVampire ? (
                  <span className="inline-flex items-center gap-1 text-[13px]">
                    · <Droplet className="h-3 w-3 text-danger" aria-hidden /> Vampire {c.vampire.stage}
                  </span>
                ) : null}
                {c.werewolf.isWerewolf ? (
                  <span className="inline-flex items-center gap-1 text-[13px]">
                    · <Moon className="h-3 w-3 text-info" aria-hidden /> Werewolf
                  </span>
                ) : null}
                <span className="text-fg-subtle">· {c.lastSeen != null ? `saved ${timeAgo(c.lastSeen)}` : "not saved yet"}</span>
              </p>
            </div>
            <dl className="flex flex-wrap gap-x-8 gap-y-2">
              {c.level >= 50 ? figure("Champion Points", formatNumber(c.championPoints)) : figure("Level", String(c.level))}
              {c.lastSeen != null ? figure("Gold", formatNumber(c.gold ?? 0), "text-gold") : null}
              {c.lastSeen != null && (c.alliancePoints ?? 0) > 0 ? figure("Alliance Points", formatNumber(c.alliancePoints ?? 0)) : null}
            </dl>
          </header>
        ) : null}
        {c ? <CharacterTabs id={id} sections={CHARACTER_SECTIONS} /> : null}
        {children}
      </div>
    </div>
  );
}
