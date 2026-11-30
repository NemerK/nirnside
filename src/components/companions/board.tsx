import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { GameIcon } from "@/components/game-icon";
import { Meter } from "@/components/gauges";
import { SortableTable } from "@/components/sortable-table";
import { TABLE } from "./table-style";
import { timeAgo } from "@/lib/format";
import { qualityColor } from "@/lib/game/quality";
import { COMPANION_FILTERS, companionShortName, companionTags, type CompanionProfile, type KeepsakeInput } from "@/lib/game/companions";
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
  return at ? <span title={new Date(at * 1000).toLocaleString()}>{timeAgo(at)}</span> : <span className="text-fg-subtle" title="The game only reports a companion's level, skills and gear while they are summoned. Nothing has been saved with this one out yet.">Not read yet</span>;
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
function AccountTable({ data }: { data: CompanionPageData }) {
  const { guide, maxLevel } = data;
  return (
    <div className={`${PANEL} overflow-x-auto`}>
      <SortableTable
        {...TABLE}
        caption="Companions, account-wide"
        filters={COMPANION_FILTERS}
        columns={[
          { label: "Companion" },
          { label: "Level", cellClassName: "whitespace-nowrap tabular-nums" },
          { label: "Perk" },
          { label: "Keepsake", title: "Sort by keepsakes unlocked" },
          { label: "Last seen out", num: true, className: "text-right", cellClassName: "text-right text-fg-subtle" },
        ]}
        rows={guide.companions.map((c) => ({
          key: String(c.collectibleId),
          tags: companionTags(c),
          text: [c.name, c.perk?.name, c.keepsake?.name, c.race, c.theme].filter(Boolean).join(" "),
          sort: [c.name, c.level, c.perk?.name ?? null, c.keepsake ? (c.keepsake.unlocked ? 0 : 1) : null, c.seenAt == null ? null : -c.seenAt],
          cells: [
            <Link key="n" href={`/companions/${c.collectibleId}`} className="flex items-center gap-2.5 text-fg hover:text-accent">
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

/**
 * Each character's own: characters down, recruited companions across.
 * A roster is far longer than the list of companions, so this way round
 * the grid fits its panel at any width instead of scrolling sideways.
 */
function CharacterGrid({ data }: { data: CompanionPageData }) {
  const { guide, characters } = data;
  if (!data.hasCharacterRows) {
    return (
      <p className={`${PANEL} px-4 py-3 ${NOTE}`}>
        Not saved yet. Log in on each character once with Snapshot 0.9.51 or newer: every login records which companions that character
        has recruited, and rapport is read whenever a companion is out at the save.
      </p>
    );
  }
  const companions = guide.companions.filter((c) => c.owned || c.characters.some((r) => r.introQuestDone));
  const saved = characters.filter((ch) => companions.some((c) => c.characters.some((r) => r.characterId === ch.id && (r.introQuestDone != null || r.rapport))));
  const waiting = characters.length - saved.length;
  return (
    <>
      <div className={`${PANEL} overflow-x-auto`}>
        <SortableTable
          {...TABLE}
          crosshair
          caption="Recruited and rapport, per character"
          filters={[
            { id: "recruited", label: "Has recruited", title: "Has done at least one companion's introductory quest" },
            { id: "rapport", label: "Rapport read", title: "A save has seen a companion out on this character" },
            { id: "none", label: "None recruited" },
          ]}
          columns={[
            { label: "Character" },
            ...companions.map((c) => ({ label: companionShortName(c.name), title: `Sort by ${c.name}: rapport, then recruited`, className: "text-center px-1.5! last:pr-4!", cellClassName: "text-center px-1.5! last:pr-4!" })),
          ]}
          rows={saved.map((ch) => {
            const own = companions.map((c) => c.characters.find((r) => r.characterId === ch.id) ?? null);
            return {
              key: ch.id,
              tags: [own.some((r) => r?.introQuestDone) ? "recruited" : "none", ...(own.some((r) => r?.rapport) ? ["rapport"] : [])],
              text: ch.name,
              sort: [ch.name, ...own.map((r) => (!r ? null : r.rapportValue != null ? -100000 - r.rapportValue : r.introQuestDone ? 0 : 1))],
              cells: [
                <Link key="c" href={`/characters/${encodeURIComponent(ch.id)}`} className="whitespace-nowrap text-fg hover:text-accent">{ch.name}</Link>,
                ...own.map((r, i) => {
                  const title = r
                    ? [r.rapport ? `Rapport: ${r.rapport}${r.rapportValue != null ? ` (${r.rapportValue})` : ""}` : null, r.rapportDescription, r.seenAt ? `Seen out ${timeAgo(r.seenAt)}` : null].filter(Boolean).join("\n") || undefined
                    : undefined;
                  return (
                    <span key={companions[i].collectibleId} title={title}>
                      {!r || (r.introQuestDone == null && !r.rapport) ? (
                        <span className="text-fg-subtle">·</span>
                      ) : r.rapport ? (
                        <span className="text-fg">{r.rapport}</span>
                      ) : r.introQuestDone ? (
                        <Check className="mx-auto h-4 w-4 text-emerald-500" aria-label="Recruited; rapport not seen yet" />
                      ) : (
                        <Minus className="mx-auto h-4 w-4 text-fg-subtle" aria-label="Introductory quest not done" />
                      )}
                    </span>
                  );
                }),
              ],
            };
          })}
        />
      </div>
      {waiting > 0 ? (
        <p className="mt-2 text-[12px] text-fg-subtle">
          {waiting} more {waiting === 1 ? "character appears" : "characters appear"} here after logging in once with Snapshot 0.9.51 or newer.
        </p>
      ) : null}
    </>
  );
}

export function CompanionShared({ c, maxLevel }: { c: CompanionProfile; maxLevel: number }) {
  const known = c.level != null;
  return (
    <div className={`${PANEL} p-4`}>
      <h3 className={HEAD}>Level, bar and gear</h3>
      <p className="text-[12px] text-fg-subtle">Shared by every character</p>
      {!known ? (
        <p className={`mt-2 ${NOTE}`}>
          {c.owned ? "The game only reports level, skills and gear for the companion that is summoned when it saves. Summon this one, then log out or /reloadui." : "Not recruited on this account."}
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
              <ul className="mt-1.5 space-y-1 text-[13px]">
                {c.gear.map((g) => (
                  <li key={g.slot} className="flex items-baseline gap-2">
                    <span className="w-20 shrink-0 text-fg-subtle">{g.slot}</span>
                    <span className="min-w-0" style={{ color: qualityColor(g.quality, "var(--fg)") }}>{g.name}</span>
                    {g.trait ? <span className="shrink-0 text-fg-subtle">{g.trait}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {c.bar.length === 0 && c.gear.length === 0 ? (
            <p className={NOTE}>Bar and gear appear after a save with Snapshot 0.9.51 or newer while this companion is out.</p>
          ) : null}
          <p className="text-[12px] text-fg-subtle">As of the last save with them out: <Seen at={c.seenAt} /></p>
        </div>
      )}
    </div>
  );
}

/** Where there is something to read first: rapport seen, then recruited, then the rest. */
function ownOrder(rows: CompanionProfile["characters"]): CompanionProfile["characters"] {
  const weight = (r: CompanionProfile["characters"][number]) => (r.rapportValue != null || r.rapport ? 0 : r.introQuestDone ? 1 : 2);
  return [...rows].sort((a, b) => weight(a) - weight(b) || (b.rapportValue ?? 0) - (a.rapportValue ?? 0));
}

export function CompanionOwn({ c, data }: { c: CompanionProfile; data: CompanionPageData }) {
  const { min, max } = data.rapport;
  return (
    <div className={`${PANEL} p-4`}>
      <h3 className={HEAD}>Rapport on each character</h3>
      {c.characters.length === 0 ? (
        <p className={`mt-2 ${NOTE}`}>Not saved yet for any character (Snapshot 0.9.51 or newer).</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <SortableTable
          {...TABLE}
            caption={`${c.name}, per character`}
            toolsClassName="pb-2"
            filters={[
              { id: "recruited", label: "Recruited" },
              { id: "not", label: "Not yet" },
              { id: "rapport", label: "Rapport read" },
            ]}
            columns={[
              { label: "Character" },
              { label: "Recruited", title: "The introductory quest, done on this character" },
              { label: "Rapport", title: "Sort by rapport" },
              { label: "Seen out", num: true, className: "text-right", cellClassName: "text-right whitespace-nowrap text-fg-subtle" },
            ]}
            rows={ownOrder(c.characters).map((r) => ({
              key: r.characterId,
              tags: [...(r.introQuestDone ? ["recruited"] : r.introQuestDone === false ? ["not"] : []), ...(r.rapport ? ["rapport"] : [])],
              text: r.character,
              sort: [r.character, r.introQuestDone == null ? null : r.introQuestDone ? 0 : 1, r.rapportValue == null ? null : -r.rapportValue, r.seenAt == null ? null : -r.seenAt],
              cells: [
                <span key="c" className="block">
                  <Link href={`/characters/${encodeURIComponent(r.characterId)}`} className="text-fg hover:text-accent">{r.character}</Link>
                  {r.costume || r.mount ? (
                    <span className="block text-[12px] text-fg-subtle">{[r.costume ? `Costume: ${r.costume}` : null, r.mount ? `Mount: ${r.mount}` : null].filter(Boolean).join(" · ")}</span>
                  ) : null}
                </span>,
                r.introQuestDone == null ? <span key="q" className="text-fg-subtle">–</span> : r.introQuestDone ? <span key="q" className="text-fg">Yes</span> : <span key="q" className="whitespace-nowrap text-fg-muted">Not yet</span>,
                r.rapport ? (
                  <span key="r" className="inline-flex w-28 flex-col gap-1 whitespace-nowrap" title={r.rapportDescription ?? undefined}>
                    <span>{r.rapport}{r.rapportValue != null ? <span className="ml-1.5 tabular-nums text-fg-subtle">{r.rapportValue}</span> : null}</span>
                    {r.rapportValue != null && min != null && max != null ? <Meter className="h-1" value={r.rapportValue - min} max={max - min} label="Rapport" /> : null}
                  </span>
                ) : <span key="r" className="text-fg-subtle">–</span>,
                r.seenAt ? <Seen key="s" at={r.seenAt} /> : <span key="s">–</span>,
              ],
            }))}
          />
        </div>
      )}
      <p className="mt-2 text-[12px] text-fg-subtle">Rapport, and any costume or mount given to them, are read while the companion is out on that character, so each dates from that save.</p>
    </div>
  );
}

export function CompanionsBoard({ data }: { data: CompanionPageData }) {
  const { guide } = data;
  const unread = guide.companions.filter((c) => c.owned && c.level == null);
  if (guide.companions.length === 0) {
    return (
      <p className={`${PANEL} px-4 py-3 ${NOTE}`}>
        No companions saved yet. Log in once with the Snapshot addon; run <code className="rounded bg-surface-2 px-1 text-fg">/nirncatalog</code> to list every companion in the game.
      </p>
    );
  }
  return (
    <div className="space-y-6">
      <section>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className={HEAD}>Account-wide</h2>
          <p className={NOTE}>
            Click a companion for who they are, what they do and their bonuses.
            {data.hasKeepsakes ? ` ${guide.keepsakes.unlocked} of ${guide.keepsakes.total} keepsakes unlocked.` : " Keepsakes come with Snapshot 0.9.51."}
          </p>
        </div>
        <AccountTable data={data} />
        {guide.looseKeepsakes.length > 0 ? (
          <div className="mt-2 text-[13px]">
            <p className="text-[12px] text-fg-subtle">Keepsakes whose own text names no companion Nirnside knows, so they sit apart from the table:</p>
            <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
              {guide.looseKeepsakes.map((k) => (
                <li key={k.collectibleId}><KeepsakeLine keepsake={k} /></li>
              ))}
            </ul>
          </div>
        ) : null}
        {unread.length > 0 ? (
          <p className="mt-2 max-w-[100ch] text-[12px] leading-relaxed text-fg-subtle">
            {unread.length === 1 ? `${unread[0].name} has` : `${unread.length} recruited companions have`} no level here yet. The game only reports level, skills,
            bar and gear for the companion that is summoned at the moment it saves (logout or /reloadui), so only one is read per save. To read
            several in one sitting: summon one, type <code className="rounded bg-surface-2 px-1 text-fg">/nirnside</code>, summon the next, type it
            again, and finish with one <code className="rounded bg-surface-2 px-1 text-fg">/reloadui</code>.
          </p>
        ) : null}
      </section>

      <section>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className={HEAD}>On each character</h2>
          <p className={NOTE}>The introductory quest and rapport are each character&apos;s own. A check is recruited; a word is the rapport last seen.</p>
        </div>
        <CharacterGrid data={data} />
      </section>
    </div>
  );
}
