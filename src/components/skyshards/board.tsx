import Link from "next/link";
import { Meter } from "@/components/gauges";
import { HaveMark } from "@/components/have";
import { SortableTable } from "@/components/sortable-table";
import { TABLE } from "@/components/companions/table-style";
import { SKILL_QUEST_FILTERS, type SkillPointQuestGroup, type SkillPointReading } from "@/lib/game/skill-points";
import { SKYSHARD_ZONE_FILTERS, skyshardZoneTags, type ShardState, type SkyshardZoneReading } from "@/lib/game/skyshards";
import type { SkyshardPageData, SkyshardRow } from "@/lib/party/skyshards";
import { haveState } from "@/lib/ui/have";
import { timeAgo } from "@/lib/format";

type Params = Record<string, string | string[] | undefined>;

const PANEL = "rounded-xl border border-border bg-surface/70";
const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

function hrefWith(sp: Params, changes: Record<string, string | null>): string {
  const next = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    const value = str(v);
    if (value) next.set(k, value);
  }
  for (const [k, v] of Object.entries(changes)) {
    if (v == null || v === "") next.delete(k);
    else next.set(k, v);
  }
  const query = next.toString();
  return query ? `?${query}` : "?";
}

const ROSTER_FILTERS = [
  { id: "left", label: "Skyshards left" },
  { id: "done", label: "All absorbed" },
  { id: "unread", label: "Not read yet", title: "No logout with Snapshot 0.9.56 or later on this character" },
];

const SHARD_WORD: Record<ShardState, string> = { absorbed: "Absorbed", seen: "Seen, not absorbed", missing: "Not found" };

/**
 * Skyshards for the whole roster, then one character's zones. Everything
 * here is the game's own answer at each character's last save: which
 * skyshards they have absorbed, the game's hint for each, and the skill
 * points three of them make.
 */
export function SkyshardBoard({ data, sp }: { data: SkyshardPageData; sp: Params }) {
  if (!data.listed) {
    return (
      <p className="max-w-[70ch] text-[14px] leading-relaxed text-fg-muted">
        No save has listed the game&apos;s skyshards yet. Update the Nirnside Snapshot addon to 0.9.56 or later and log out once; the zones and hints come from that one
        logout, and each character&apos;s own skyshards from a logout on that character.
      </p>
    );
  }
  const read = data.rows.filter((r) => r.reading.known);
  const picked = data.rows.find((r) => r.id === str(sp.c)) ?? read.find((r) => r.reading.absorbed < r.reading.total) ?? read[0] ?? data.rows[0] ?? null;

  return (
    <div className="space-y-8 pb-6">
      <section aria-label="Characters">
        <div className={`${PANEL} overflow-x-auto`}>
          <SortableTable
            {...TABLE}
            caption="Skill points by character"
            filters={ROSTER_FILTERS}
            columns={[
              { label: "Character" },
              { label: "Earned", num: true, className: "text-right", cellClassName: "text-right tabular-nums", title: "Every skill point the character has: spent plus unspent, as the game counts them" },
              { label: "Unspent", num: true, className: "text-right", cellClassName: "text-right tabular-nums", title: "Skill points not yet spent, at the last save" },
              { label: "Skyshards", title: "Absorbed, of every skyshard in the game" },
              { label: "Quests", num: true, className: "text-right", cellClassName: "text-right tabular-nums", title: "Skill point quests done, of the ones on UESP's list that can be checked" },
              { label: "To next", num: true, className: "text-right", cellClassName: "text-right tabular-nums", title: "Skyshards still needed for the next skill point" },
              { label: "Saved", num: true, className: "text-right", cellClassName: "text-right text-fg-subtle whitespace-nowrap" },
            ]}
            rows={data.rows.map((row) => {
              const r = row.reading;
              const quests = row.points.sources.find((x) => x.id === "quests");
              const on = picked?.id === row.id;
              return {
                key: row.id,
                tags: [!r.known ? "unread" : r.absorbed >= r.total ? "done" : "left"],
                text: row.name,
                className: on ? "bg-accent-soft/60" : undefined,
                sort: [row.name, row.points.earned, row.unspent, r.known ? r.absorbed : null, quests?.points ?? null, r.known ? r.toNextPoint : null, row.lastSeen == null ? null : -row.lastSeen],
                cells: [
                  <Link key="n" href={`${hrefWith(sp, { c: row.id, show: null })}#zones`} aria-current={on ? "true" : undefined} className="whitespace-nowrap text-fg hover:text-accent">
                    {row.name}
                  </Link>,
                  <span key="e" className={row.points.earned != null ? "text-fg" : "text-fg-subtle"}>{row.points.earned ?? "–"}</span>,
                  <span key="u" className={row.unspent ? "text-fg" : "text-fg-subtle"}>{row.unspent ?? "–"}</span>,
                  r.known ? (
                    <span key="s" className="flex min-w-[7.5rem] items-center gap-2.5">
                      <HaveMark state={haveState(r.absorbed, r.total)} have={r.absorbed} total={r.total} size={16} title={`${r.absorbed} of ${r.total} absorbed`} />
                      <span className="whitespace-nowrap tabular-nums text-fg">
                        {r.absorbed}
                        <span className="text-fg-subtle"> / {r.total}</span>
                      </span>
                      <Meter value={r.absorbed} max={r.total} className="h-1 min-w-10 flex-1" />
                    </span>
                  ) : (
                    <span key="s" className="flex items-center gap-2 text-fg-subtle">
                      <HaveMark state="unknown" size={16} title="Not read yet" /> Not read yet
                    </span>
                  ),
                  quests?.points != null ? (
                    <span key="q">
                      {quests.points}
                      <span className="text-fg-subtle"> / {quests.of}</span>
                    </span>
                  ) : (
                    <span key="q" className="text-fg-subtle">–</span>
                  ),
                  <span key="t" className={r.known && r.toNextPoint > 0 ? "text-fg" : "text-fg-subtle"}>{r.known && r.toNextPoint > 0 ? r.toNextPoint : "–"}</span>,
                  <span key="l">{row.lastSeen ? timeAgo(row.lastSeen) : "–"}</span>,
                ],
              };
            })}
          />
        </div>
        {read.length < data.rows.length ? (
          <p className="mt-2 max-w-[80ch] text-[12px] leading-relaxed text-fg-subtle">
            Skyshards are each character&apos;s own, so a character shows here after one logout with Snapshot 0.9.56 or later. {data.rows.length - read.length} of{" "}
            {data.rows.length} still to log in.
          </p>
        ) : null}
      </section>

      {picked ? <Detail row={picked} sp={sp} /> : null}
    </div>
  );
}

const CHIP = (on: boolean) => `inline-flex items-baseline gap-1.5 rounded-md border px-2.5 py-1 ${on ? "border-accent/50 bg-accent-soft text-fg" : "border-border text-fg-muted hover:text-fg"}`;

/** One character: where their skill points came from, then skyshards or quests in detail. */
function Detail({ row, sp }: { row: SkyshardRow; sp: Params }) {
  const part = str(sp.part) === "quests" ? "quests" : "skyshards";
  return (
    <section id="zones" aria-label={row.name} className="scroll-mt-4">
      <h2 className="mb-3 text-[17px] font-medium text-fg">{row.name}</h2>
      <Sources points={row.points} />
      <nav aria-label="Show" className="mb-4 mt-5 flex flex-wrap gap-1.5 text-[13px]">
        {(
          [
            ["skyshards", "Skyshards", row.reading.known ? `${row.reading.absorbed}/${row.reading.total}` : null],
            ["quests", "Quests", row.points.questsRead ? `${row.points.sources.find((x) => x.id === "quests")?.points}/${row.points.sources.find((x) => x.id === "quests")?.of}` : null],
          ] as const
        ).map(([id, label, count]) => (
          <Link key={id} href={hrefWith(sp, { c: row.id, part: id === "skyshards" ? null : id, show: null })} scroll={false} aria-current={part === id ? "page" : undefined} className={CHIP(part === id)}>
            {label} {count ? <span className="text-[12px] tabular-nums text-fg-subtle">{count}</span> : null}
          </Link>
        ))}
      </nav>
      {part === "quests" ? <Quests row={row} sp={sp} /> : <Zones row={row} sp={sp} />}
    </section>
  );
}

/**
 * The game's own total beside what each source gave. What the sources do
 * not account for is shown as "not placed", so the list's gaps are in view.
 */
function Sources({ points }: { points: SkillPointReading }) {
  return (
    <div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <li className={`${PANEL} px-3 py-2.5`} title="Spent plus unspent, as the game counts them">
          <p className="text-[12px] text-fg-muted">Earned</p>
          <p className="mt-0.5 text-[20px] leading-tight tabular-nums text-fg">{points.earned ?? "–"}</p>
          <p className="text-[12px] text-fg-subtle">{points.earned != null ? "the game's count" : "from Snapshot 0.9.57"}</p>
        </li>
        {points.sources.map((source) => (
          <li key={source.id} className={`${PANEL} px-3 py-2.5`}>
            <p className="text-[12px] text-fg-muted">{source.label}</p>
            <p className="mt-0.5 text-[20px] leading-tight tabular-nums text-fg">
              {source.points ?? "–"}
              {source.of != null ? <span className="text-[13px] text-fg-subtle"> / {source.of}</span> : null}
            </p>
            <p className="text-[12px] text-fg-subtle">{source.points == null ? "not read yet" : source.trust === "game" ? "from the game" : "by UESP's list"}</p>
          </li>
        ))}
        <li className={`${PANEL} px-3 py-2.5`} title="Earned, minus what the four sources add up to">
          <p className="text-[12px] text-fg-muted">Not placed</p>
          <p className="mt-0.5 text-[20px] leading-tight tabular-nums text-fg">{points.unplaced ?? "–"}</p>
          <p className="text-[12px] text-fg-subtle">{points.unplaced == null ? "needs every source" : "see below"}</p>
        </li>
      </ul>
      <p className="mt-2 max-w-[90ch] text-[12px] leading-relaxed text-fg-subtle">
        {points.unplaced != null && points.unplaced < 0
          ? "The sources add up to more than the game's total, so the list counts something that gave this character no point. "
          : ""}
        Not placed are the points Nirnside has no list for yet: public dungeon group events, the optional Folium Discognitum, and any quest UESP&apos;s list misses or gives no
        id for.
      </p>
    </div>
  );
}

function Quests({ row, sp }: { row: SkyshardRow; sp: Params }) {
  const p = row.points;
  if (!p.questsRead) {
    return <p className="max-w-[70ch] text-[13px] text-fg-muted">Not read yet. Log out once on {row.name} with Snapshot 0.9.56 or later.</p>;
  }
  const tagsOf = (g: SkillPointQuestGroup) => [g.done >= g.total ? "done" : "left"];
  const chips = SKILL_QUEST_FILTERS.map((f) => ({ ...f, count: p.groups.filter((g) => tagsOf(g).includes(f.id)).length })).filter((f) => f.count > 0);
  const show = chips.find((f) => f.id === str(sp.show))?.id ?? null;
  const groups = show ? p.groups.filter((g) => tagsOf(g).includes(show)) : p.groups;
  return (
    <>
      <p className="mb-3 max-w-[90ch] text-[12px] leading-relaxed text-fg-subtle">
        The quests UESP lists as rewarding a skill point, checked by quest id against what {row.name} has completed. It is a wiki&apos;s list, not the game&apos;s: the
        &ldquo;Not placed&rdquo; figure above says how far it is from the game&apos;s own total.
      </p>
      <nav aria-label="Show quests" className="mb-3 flex flex-wrap gap-1.5 text-[13px]">
        {[{ id: null as string | null, label: "All", count: p.groups.length }, ...chips].map((f) => (
          <Link key={f.id ?? "all"} href={hrefWith(sp, { c: row.id, part: "quests", show: f.id })} scroll={false} aria-current={show === f.id ? "page" : undefined} className={CHIP(show === f.id)}>
            {f.label} <span className="text-[12px] tabular-nums text-fg-subtle">{f.count}</span>
          </Link>
        ))}
      </nav>
      <ul className="grid grid-cols-1 items-start gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <li key={g.name}>
            <details className={`group ${PANEL} open:bg-surface`}>
              <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-2.5 [&::-webkit-details-marker]:hidden">
                <HaveMark state={haveState(g.done, g.total)} have={g.done} total={g.total} title={`${g.done} of ${g.total} done`} />
                <span className={`min-w-0 flex-1 text-[14px] leading-snug ${g.total > 0 && g.done >= g.total ? "text-fg-muted" : "text-fg"}`}>{g.name}</span>
                <span className="shrink-0 text-[13px] tabular-nums text-fg">
                  {g.done}/{g.total}
                </span>
              </summary>
              <ul className="space-y-1.5 border-t border-border px-3 py-2.5">
                {g.quests.map((q) => (
                  <li key={`${q.id}-${q.name}`} className="flex items-start gap-2.5 text-[13px] leading-snug">
                    <span className="mt-0.5">
                      <HaveMark state={q.done == null ? "unknown" : q.done ? "all" : "none"} size={14} title={q.done == null ? "Cannot be checked" : q.done ? "Done" : "Not done"} />
                    </span>
                    <span className={q.done ? "text-fg-subtle" : "text-fg"}>
                      {q.name}
                      {g.name === "Dungeons" && q.zone ? <span className="text-fg-subtle"> · {q.zone}</span> : null}
                      {q.done == null ? <span className="text-fg-subtle"> · no usable id on UESP, so it cannot be checked</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}

function Zones({ row, sp }: { row: SkyshardRow; sp: Params }) {
  const r = row.reading;
  const chips = SKYSHARD_ZONE_FILTERS.map((f) => ({ ...f, count: r.zones.filter((z) => skyshardZoneTags(z).includes(f.id)).length })).filter((f) => f.count > 0);
  const show = chips.find((f) => f.id === str(sp.show))?.id ?? null;
  const zones = show ? r.zones.filter((z) => skyshardZoneTags(z).includes(show)) : r.zones;
  if (!r.known) return <p className="max-w-[70ch] text-[13px] text-fg-muted">Not read yet. Log out once on {row.name} with Snapshot 0.9.56 or later.</p>;
  return (
    <>
      <p className="mb-3 max-w-[80ch] text-[12px] text-fg-subtle">
        {r.absorbed} of {r.total} skyshards, which made {r.points} of {r.pointsTotal} skill points{r.toNextPoint > 0 ? `; ${r.toNextPoint} more to the next` : ""}. {r.zonesComplete} of{" "}
        {r.zones.length} zones complete. Open a zone for the game&apos;s hint to each skyshard; what is left comes first.
      </p>
      <nav aria-label="Show zones" className="mb-3 flex flex-wrap gap-1.5 text-[13px]">
        {[{ id: null as string | null, label: "All", count: r.zones.length, title: undefined as string | undefined }, ...chips].map((f) => (
          <Link key={f.id ?? "all"} href={hrefWith(sp, { c: row.id, show: f.id })} scroll={false} title={f.title} aria-current={show === f.id ? "page" : undefined} className={CHIP(show === f.id)}>
            {f.label} <span className="text-[12px] tabular-nums text-fg-subtle">{f.count}</span>
          </Link>
        ))}
      </nav>
      <ul className="grid grid-cols-1 items-start gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {zones.map((z) => (
          <li key={z.zoneId}>
            <Zone zone={z} />
          </li>
        ))}
      </ul>
    </>
  );
}

function Zone({ zone: z }: { zone: SkyshardZoneReading }) {
  const done = z.absorbed >= z.total;
  return (
    <details className={`group ${PANEL} open:bg-surface`}>
      <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-2.5 [&::-webkit-details-marker]:hidden">
        <HaveMark state={haveState(z.absorbed, z.total)} have={z.absorbed} total={z.total} title={`${z.absorbed} of ${z.total} absorbed`} />
        <span className={`min-w-0 flex-1 text-[14px] leading-snug ${done ? "text-fg-muted" : "text-fg"}`}>{z.name}</span>
        <span className={`shrink-0 text-[13px] tabular-nums ${done ? "text-fg-subtle" : "text-fg"}`}>
          {z.absorbed}/{z.total}
        </span>
      </summary>
      <ul className="space-y-1.5 border-t border-border px-3 py-2.5">
        {z.shards.map((s) => (
          <li key={s.id} className="flex items-start gap-2.5 text-[13px] leading-snug">
            <span className="mt-0.5">
              <HaveMark state={s.state === "absorbed" ? "all" : "none"} size={14} title={SHARD_WORD[s.state]} />
            </span>
            <span className={s.state === "absorbed" ? "text-fg-subtle" : "text-fg"}>
              {s.hint ?? "The game gives no hint for this one."}
              {s.state === "seen" ? <span className="text-fg-subtle"> · seen, not absorbed</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
