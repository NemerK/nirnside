import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { GameIcon } from "@/components/game-icon";
import { Meter } from "@/components/gauges";
import { SortableTable } from "@/components/sortable-table";
import { TABLE } from "./table-style";
import { timeAgo } from "@/lib/format";
import { qualityColor } from "@/lib/game/quality";
import { companionShortName, type CompanionProfile, type KeepsakeInput } from "@/lib/game/companions";
import type { CompanionPageData } from "@/lib/party/companions";

/**
 * The Companions page, written once for every look. Two halves, the way
 * the game splits a companion (its help text, quoted in game/companions.ts):
 * what the account shares, and what is each character's own.
 */

const PANEL = "rounded-xl border border-border bg-surface/70";
const HEAD = "text-[15px] font-semibold text-fg";
const NOTE = "text-[13px] text-fg-muted";

function Seen({ at }: { at: number | null }) {
  return at ? <span title={new Date(at * 1000).toLocaleString()}>{timeAgo(at)}</span> : <span className="text-fg-subtle">Not seen out yet</span>;
}

function KeepsakeLine({ keepsake }: { keepsake: KeepsakeInput | null }) {
  if (!keepsake) return <span className="text-fg-subtle" title="No saved keepsake names this companion">–</span>;
  return (
    <span className="inline-flex items-center gap-1.5" title={[keepsake.description, keepsake.hint].filter(Boolean).join("\n\n") || undefined}>
      {keepsake.unlocked ? <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-label="Unlocked" /> : <Minus className="h-3.5 w-3.5 shrink-0 text-fg-subtle" aria-label="Not unlocked" />}
      <span className={keepsake.unlocked ? "text-fg" : "text-fg-muted"}>{keepsake.name}</span>
    </span>
  );
}

/** Account-wide: one row per companion, sortable. */
function AccountTable({ data, selected }: { data: CompanionPageData; selected: number | null }) {
  const { guide, maxLevel } = data;
  return (
    <div className={`${PANEL} overflow-x-auto`}>
      <SortableTable
          {...TABLE}
        caption="Companions, account-wide"
        columns={[
          { label: "Companion" },
          { label: "Level", num: true, className: "text-right", cellClassName: "text-right tabular-nums" },
          { label: "Perk" },
          { label: "Keepsake", title: "Sort by keepsakes unlocked" },
          { label: "Last seen out", num: true, className: "text-right", cellClassName: "text-right text-fg-subtle" },
        ]}
        rows={guide.companions.map((c) => ({
          key: String(c.collectibleId),
          className: c.collectibleId === selected ? "bg-accent-soft" : undefined,
          sort: [c.name, c.level, c.perk?.name ?? null, c.keepsake ? (c.keepsake.unlocked ? 0 : 1) : null, c.seenAt == null ? null : -c.seenAt],
          cells: [
            <Link key="n" href={`/companions?c=${c.collectibleId}`} scroll={false} className="flex items-center gap-2.5 text-fg hover:text-accent">
              <GameIcon name={c.name} icon={c.icon} size={28} />
              <span>
                {c.name}
                {!c.owned ? <span className="ml-2 text-[12px] text-fg-subtle">Not recruited</span> : null}
              </span>
            </Link>,
            c.level == null ? <span key="l" className="text-fg-subtle">–</span> : <span key="l">{c.maxed ? `${c.level} (max)` : `${c.level} / ${maxLevel}`}</span>,
            <span key="p" className="text-fg-muted" title={c.perk?.description ?? undefined}>{c.perk?.name ?? "–"}</span>,
            <KeepsakeLine key="k" keepsake={c.keepsake} />,
            c.owned ? <Seen key="s" at={c.seenAt} /> : <span key="s">–</span>,
          ],
        }))}
      />
    </div>
  );
}

/** Each character's own: characters across, companions down. */
function CharacterGrid({ data }: { data: CompanionPageData }) {
  const { guide, characters } = data;
  const rows = guide.companions.filter((c) => c.owned || c.characters.some((r) => r.introQuestDone));
  if (!data.hasCharacterRows) {
    return (
      <p className={`${PANEL} px-4 py-3 ${NOTE}`}>
        Not saved yet. Log in on each character once with Snapshot 0.9.51 or newer: every login records which companions that character
        has recruited, and rapport is read whenever a companion is out at the save.
      </p>
    );
  }
  return (
    <div className={`${PANEL} overflow-x-auto`}>
      <table className={TABLE.className} data-crosshair>
        <caption className="sr-only">Recruited and rapport, per character</caption>
        <thead className={TABLE.headClassName}>
          <tr className={TABLE.headRowClassName}>
            <th scope="col">Companion</th>
            {characters.map((ch) => (
              <th key={ch.id} scope="col" className="whitespace-nowrap text-center">
                <Link href={`/characters/${encodeURIComponent(ch.id)}`} className="hover:text-accent">{ch.name}</Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.collectibleId} className={TABLE.bodyRowClassName}>
              <td className="whitespace-nowrap">
                <Link href={`/companions?c=${c.collectibleId}`} scroll={false} className="text-fg hover:text-accent">{c.name}</Link>
              </td>
              {characters.map((ch) => {
                const own = c.characters.find((r) => r.characterId === ch.id);
                const title = own
                  ? [own.rapport ? `Rapport: ${own.rapport}${own.rapportValue != null ? ` (${own.rapportValue})` : ""}` : null, own.rapportDescription, own.seenAt ? `Seen out ${timeAgo(own.seenAt)}` : null]
                      .filter(Boolean)
                      .join("\n") || undefined
                  : undefined;
                return (
                  <td key={ch.id} className="text-center" title={title}>
                    {!own || own.introQuestDone == null && !own.rapport ? (
                      <span className="text-fg-subtle" title="Not saved for this character yet">·</span>
                    ) : own.rapport ? (
                      <span className="text-fg">{own.rapport}</span>
                    ) : own.introQuestDone ? (
                      <Check className="mx-auto h-4 w-4 text-emerald-500" aria-label="Recruited; rapport not seen yet" />
                    ) : (
                      <Minus className="mx-auto h-4 w-4 text-fg-subtle" aria-label="Introductory quest not done" />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Shared({ c, maxLevel }: { c: CompanionProfile; maxLevel: number }) {
  const known = c.level != null;
  return (
    <div className={`${PANEL} p-4`}>
      <h3 className={HEAD}>Shared by every character</h3>
      {!known ? (
        <p className={`mt-2 ${NOTE}`}>
          {c.owned ? "Level, skills and gear are read while this companion is out at a save. Summon them and log out or /reloadui once." : "Not recruited on this account."}
        </p>
      ) : (
        <div className="mt-3 space-y-4">
          <div>
            <div className="flex items-baseline justify-between text-[13px]">
              <span className="text-fg">{c.maxed ? `Level ${c.level}, the cap` : `Level ${c.level} of ${maxLevel}`}</span>
              {!c.maxed && c.xp != null && c.xpForLevel ? <span className="tabular-nums text-fg-subtle">{c.xp.toLocaleString()} / {c.xpForLevel.toLocaleString()} XP</span> : null}
            </div>
            <Meter className="mt-1.5 h-1.5" value={c.maxed ? 1 : c.xp ?? 0} max={c.maxed ? 1 : c.xpForLevel || 1} label="Experience in this level" />
          </div>

          {c.bar.length > 0 ? (
            <div>
              <p className="text-[12px] text-fg-subtle">Action bar</p>
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {c.bar.map((s) => (
                  <li key={s.slot} title={`${s.name ?? "Ability"}${s.ultimate ? " (ultimate)" : ""}`} className={s.ultimate ? "ml-2" : undefined}>
                    <GameIcon name={s.name ?? "Ability"} icon={s.icon} size={36} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {c.gear.length > 0 ? (
            <div>
              <p className="text-[12px] text-fg-subtle">Gear{c.outfit ? ` · outfit: ${c.outfit}` : ""}</p>
              <ul className="mt-1.5 grid grid-cols-1 gap-x-4 gap-y-1 text-[13px] 2xl:grid-cols-2">
                {c.gear.map((g) => (
                  <li key={g.slot} className="flex items-baseline gap-2">
                    <span className="w-20 shrink-0 text-fg-subtle">{g.slot}</span>
                    <span className="min-w-0 truncate" style={{ color: qualityColor(g.quality, "var(--fg)") }} title={g.name}>{g.name}</span>
                    {g.trait ? <span className="shrink-0 text-fg-subtle">{g.trait}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {c.skillLines.length > 0 ? (
            <div>
              <p className="text-[12px] text-fg-subtle">Skill lines</p>
              <ul className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {c.skillLines.map((l) => (
                  <li key={l.lineId} className="rounded-lg border border-border/60 px-2.5 py-2">
                    <div className="flex items-baseline justify-between gap-2 text-[13px]">
                      <span className={l.active === false ? "text-fg-muted" : "text-fg"}>
                        {l.name}
                        {l.type ? <span className="ml-1.5 text-[12px] text-fg-subtle">{l.type}</span> : null}
                      </span>
                      {l.rank != null ? <span className="tabular-nums text-fg-muted">Rank {l.rank}</span> : null}
                    </div>
                    {l.abilities?.length ? (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {l.abilities.map((a) => (
                          <span
                            key={a.abilityId}
                            className={a.unlocked === false ? "opacity-35" : undefined}
                            title={[a.name, a.unlocked === false && a.rankRequired ? `Unlocks at rank ${a.rankRequired}` : null, a.description].filter(Boolean).join("\n")}
                          >
                            <GameIcon name={a.name ?? "Ability"} icon={a.icon} size={26} />
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className={NOTE}>Skill lines, bar and gear appear after a save with Snapshot 0.9.51 or newer while this companion is out.</p>
          )}
          <p className="text-[12px] text-fg-subtle">As of the last save with them out: <Seen at={c.seenAt} /></p>
        </div>
      )}
    </div>
  );
}

function Own({ c, data }: { c: CompanionProfile; data: CompanionPageData }) {
  const { min, max } = data.rapport;
  return (
    <div className={`${PANEL} p-4`}>
      <h3 className={HEAD}>{companionShortName(c.name)} on each character</h3>
      {c.characters.length === 0 ? (
        <p className={`mt-2 ${NOTE}`}>Not saved yet for any character (Snapshot 0.9.51 or newer).</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <SortableTable
          {...TABLE}
            caption={`${c.name}, per character`}
            columns={[
              { label: "Character" },
              { label: "Recruited", title: "The introductory quest, done on this character" },
              { label: "Rapport", title: "Sort by rapport" },
              { label: "Costume" },
              { label: "Mount" },
              { label: "Seen out", num: true, className: "text-right", cellClassName: "text-right text-fg-subtle" },
            ]}
            rows={c.characters.map((r) => ({
              key: r.characterId,
              sort: [r.character, r.introQuestDone == null ? null : r.introQuestDone ? 0 : 1, r.rapportValue, r.costume, r.mount, r.seenAt == null ? null : -r.seenAt],
              cells: [
                <Link key="c" href={`/characters/${encodeURIComponent(r.characterId)}`} className="whitespace-nowrap text-fg hover:text-accent">{r.character}</Link>,
                r.introQuestDone == null ? <span key="q" className="text-fg-subtle">–</span> : r.introQuestDone ? <span key="q" className="text-fg">Yes</span> : <span key="q" className="text-fg-muted">Not yet</span>,
                r.rapport ? (
                  <span key="r" className="inline-flex min-w-24 flex-col gap-1 whitespace-nowrap" title={r.rapportDescription ?? undefined}>
                    <span>{r.rapport}{r.rapportValue != null ? <span className="ml-1.5 tabular-nums text-fg-subtle">{r.rapportValue}</span> : null}</span>
                    {r.rapportValue != null && min != null && max != null ? <Meter className="h-1" value={r.rapportValue - min} max={max - min} label="Rapport" /> : null}
                  </span>
                ) : <span key="r" className="text-fg-subtle">–</span>,
                <span key="co" className="text-fg-muted">{r.costume ?? "–"}</span>,
                <span key="m" className="text-fg-muted">{r.mount ?? "–"}</span>,
                r.seenAt ? <Seen key="s" at={r.seenAt} /> : <span key="s">–</span>,
              ],
            }))}
          />
        </div>
      )}
      <p className="mt-2 text-[12px] text-fg-subtle">Rapport, costume and mount are read while the companion is out on that character, so each dates from that save.</p>
    </div>
  );
}

function Detail({ c, data }: { c: CompanionProfile; data: CompanionPageData }) {
  return (
    <section aria-label={c.name}>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <GameIcon name={c.name} icon={c.icon} size={44} />
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-fg">{c.name}</h2>
          <p className={NOTE}>
            {[c.race, c.gender, c.theme ? `${c.theme} themed` : null].filter(Boolean).join(" · ") || "Details come with a catalog scan"}
            <Link href={`/encyclopedia/companions#c-${c.collectibleId}`} className="ml-3 text-accent hover:underline">In the Library</Link>
          </p>
        </div>
      </div>
      {c.perk?.name ? (
        <p className={`mb-3 ${NOTE}`}>
          <span className="text-fg">{c.perk.name}.</span> {c.perk.description}
          {c.keepsake ? (
            <span className="ml-1">
              {c.keepsake.unlocked ? `Always on: ${c.keepsake.name} is unlocked.` : `${c.keepsake.name} would keep it on without them out.`}
            </span>
          ) : null}
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Shared c={c} maxLevel={data.maxLevel} />
        <Own c={c} data={data} />
      </div>
    </section>
  );
}

export function CompanionsBoard({ data, selectedId }: { data: CompanionPageData; selectedId: number | null }) {
  const { guide } = data;
  if (guide.companions.length === 0) {
    return (
      <p className={`${PANEL} px-4 py-3 ${NOTE}`}>
        No companions saved yet. Log in once with the Snapshot addon; run <code className="rounded bg-surface-2 px-1 text-fg">/nirncatalog</code> to list every companion in the game.
      </p>
    );
  }
  const selected = guide.companions.find((c) => c.collectibleId === selectedId) ?? guide.companions.find((c) => c.owned && c.level != null) ?? guide.companions[0];
  return (
    <div className="space-y-6">
      <section>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className={HEAD}>Account-wide</h2>
          <p className={NOTE}>
            Level, skills, bar, gear and keepsakes.
            {data.hasKeepsakes ? ` ${guide.keepsakes.unlocked} of ${guide.keepsakes.total} keepsakes unlocked.` : " Keepsakes come with Snapshot 0.9.51."}
          </p>
        </div>
        <AccountTable data={data} selected={selected.collectibleId} />
        {guide.looseKeepsakes.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
            {guide.looseKeepsakes.map((k) => (
              <li key={k.collectibleId}><KeepsakeLine keepsake={k} /></li>
            ))}
          </ul>
        ) : null}
      </section>

      <section>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className={HEAD}>On each character</h2>
          <p className={NOTE}>The introductory quest and rapport are each character&apos;s own. A check is recruited; a word is the rapport last seen.</p>
        </div>
        <CharacterGrid data={data} />
      </section>

      <Detail c={selected} data={data} />
    </div>
  );
}
