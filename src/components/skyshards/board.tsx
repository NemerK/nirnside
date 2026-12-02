import Link from "next/link";
import { Meter } from "@/components/gauges";
import { HaveMark } from "@/components/have";
import { SortableTable } from "@/components/sortable-table";
import { TABLE } from "@/components/companions/table-style";
import { DUNGEON_FILTERS, SKILL_QUEST_FILTERS, type DungeonList, type DungeonPoint, type SkillPointQuestGroup, type SkillPointReading } from "@/lib/game/skill-points";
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
              { label: "Quests", num: true, className: "text-right", cellClassName: "text-right tabular-nums", title: "Skill point quests done: main quest, zone stories and guilds" },
              { label: "Group", num: true, className: "text-right", cellClassName: "text-right tabular-nums", title: "Group dungeon story quests done, each a skill point" },
              { label: "Public", num: true, className: "text-right", cellClassName: "text-right tabular-nums", title: "Public dungeon group events done, each a skill point" },
              { label: "Saved", num: true, className: "text-right", cellClassName: "text-right text-fg-subtle whitespace-nowrap" },
            ]}
            rows={data.rows.map((row) => {
              const r = row.reading;
              const quests = row.points.sources.find((x) => x.id === "quests");
              const group = row.points.sources.find((x) => x.id === "group");
              const open = row.points.sources.find((x) => x.id === "public");
              const dungeonCell = (key: string, source: typeof group) =>
                source?.points != null ? (
                  <Link key={key} href={`${hrefWith(sp, { c: row.id, part: "dungeons", show: null })}#zones`} className="text-fg hover:text-accent">
                    {source.points}
                    <span className="text-fg-subtle"> / {source.of}</span>
                  </Link>
                ) : (
                  <span key={key} className="text-fg-subtle">–</span>
                );
              const on = picked?.id === row.id;
              return {
                key: row.id,
                tags: [!r.known ? "unread" : r.absorbed >= r.total ? "done" : "left"],
                text: row.name,
                className: on ? "bg-accent-soft/60" : undefined,
                sort: [row.name, row.points.earned, row.unspent, r.known ? r.absorbed : null, quests?.points ?? null, group?.points ?? null, open?.points ?? null, row.lastSeen == null ? null : -row.lastSeen],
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
                  dungeonCell("g", group),
                  dungeonCell("p", open),
                  <span key="l">{row.lastSeen ? timeAgo(row.lastSeen) : "–"}</span>,
                ],
              };
            })}
          />
        </div>
        {read.length < data.rows.length ? (
          <p className="mt-2 max-w-[80ch] text-[12px] leading-relaxed text-fg-subtle">
            Skyshards and completed quests are each character&apos;s own, so a character shows them here after one logout with Snapshot 0.9.57 or later.{" "}
            {data.rows.length - read.length} of {data.rows.length} still to log in.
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
  const part = str(sp.part) === "quests" ? "quests" : str(sp.part) === "dungeons" ? "dungeons" : "skyshards";
  const d = row.points.dungeons;
  const dungeonsKnown = d.group.read || d.public.read;
  const dungeonsDone = (d.group.read ? d.group.done : 0) + (d.public.read ? d.public.done + Number(d.arena.done === true) : 0);
  const dungeonsOf = (d.group.read ? d.group.total : 0) + (d.public.read ? d.public.total + 1 : 0);
  return (
    <section id="zones" aria-label={row.name} className="scroll-mt-4">
      <h2 className="mb-3 text-[17px] font-medium text-fg">{row.name}</h2>
      <Sources points={row.points} />
      <nav aria-label="Show" className="mb-4 mt-5 flex flex-wrap gap-1.5 text-[13px]">
        {(
          [
            ["skyshards", "Skyshards", row.reading.known ? `${row.reading.absorbed}/${row.reading.total}` : null],
            ["quests", "Quests", row.points.questsRead ? `${row.points.sources.find((x) => x.id === "quests")?.points}/${row.points.sources.find((x) => x.id === "quests")?.of}` : null],
            ["dungeons", "Dungeons", dungeonsKnown ? `${dungeonsDone}/${dungeonsOf}` : null],
          ] as const
        ).map(([id, label, count]) => (
          <Link key={id} href={hrefWith(sp, { c: row.id, part: id === "skyshards" ? null : id, show: null })} scroll={false} aria-current={part === id ? "page" : undefined} className={CHIP(part === id)}>
            {label} {count ? <span className="text-[12px] tabular-nums text-fg-subtle">{count}</span> : null}
          </Link>
        ))}
      </nav>
      {part === "quests" ? <Quests row={row} sp={sp} /> : part === "dungeons" ? <Dungeons row={row} sp={sp} /> : <Zones row={row} sp={sp} />}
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
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5 min-[1560px]:grid-cols-9">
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
            <p className="text-[12px] text-fg-subtle">{source.points == null ? "not read yet" : source.trust === "game" ? "from the game" : "by the lists"}</p>
          </li>
        ))}
        <li className={`${PANEL} px-3 py-2.5`} title="Earned, minus what the sources add up to">
          <p className="text-[12px] text-fg-muted">Not placed</p>
          <p className="mt-0.5 text-[20px] leading-tight tabular-nums text-fg">{points.unplaced ?? "–"}</p>
          <p className="text-[12px] text-fg-subtle">{points.unplaced == null ? "needs every source" : points.unplaced === 0 ? "every point placed" : "see below"}</p>
        </li>
      </ul>
      <p className="mt-2 max-w-[90ch] text-[12px] leading-relaxed text-fg-subtle">
        {points.unplaced != null && points.unplaced < 0
          ? "The sources add up to more than the game's total, so the list counts something that gave this character no point. "
          : ""}
        The lists of quests and dungeons are Urich&apos;s Skill Point Finder&apos;s and UESP&apos;s, not the game&apos;s, so the game&apos;s own total is set beside them. What can
        stay not placed: the Folium Discognitum (2, a reward choice in the Mages Guild&apos;s last quest that no save records) and a tutorial&apos;s point on a character with no
        tutorial quest completed.
      </p>
    </div>
  );
}

function Quests({ row, sp }: { row: SkyshardRow; sp: Params }) {
  const p = row.points;
  if (!p.questsRead) {
    return <p className="max-w-[70ch] text-[13px] text-fg-muted">Not read yet. Log out once on {row.name} with Snapshot 0.9.57 or later.</p>;
  }
  const tagsOf = (g: SkillPointQuestGroup) => (g.total <= 0 ? [] : [g.done >= g.total ? "done" : "left"]);
  const chips = SKILL_QUEST_FILTERS.map((f) => ({ ...f, count: p.groups.filter((g) => tagsOf(g).includes(f.id)).length })).filter((f) => f.count > 0);
  const show = chips.find((f) => f.id === str(sp.show))?.id ?? null;
  const groups = show ? p.groups.filter((g) => tagsOf(g).includes(show)) : p.groups;
  return (
    <>
      <p className="mb-3 max-w-[90ch] text-[12px] leading-relaxed text-fg-subtle">
        The quests that reward a skill point, checked by quest id against what {row.name} has completed. Dungeon quests have their own list under Dungeons.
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
                      <HaveMark state={q.done == null ? "unknown" : q.done ? "all" : "none"} size={14} title={q.done == null ? "The save cannot say" : q.done ? "Done" : "Not done"} />
                    </span>
                    <span className={q.done ? "text-fg-subtle" : "text-fg"}>
                      {q.name}
                      {q.note ? <span className="text-fg-subtle"> · {q.note}</span> : null}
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

/**
 * Dungeon skill points on their own: every group dungeon by its story
 * quest, every public dungeon by its group event, and Maelstrom Arena.
 * What is left comes first.
 */
function Dungeons({ row, sp }: { row: SkyshardRow; sp: Params }) {
  const d = row.points.dungeons;
  const all = [...d.group.rows, ...d.public.rows].filter((r) => r.done != null);
  const tagOf = (r: DungeonPoint) => (r.done ? "done" : "left");
  const chips = DUNGEON_FILTERS.map((f) => ({ ...f, count: all.filter((r) => tagOf(r) === f.id).length })).filter((f) => f.count > 0);
  const show = chips.find((f) => f.id === str(sp.show))?.id ?? null;
  return (
    <>
      <p className="mb-3 max-w-[90ch] text-[12px] leading-relaxed text-fg-subtle">
        A group dungeon gives a skill point for its story quest, and a public dungeon for its group event. Each shows the dungeon, its zone and what has to be done.
      </p>
      {all.length > 0 ? (
        <nav aria-label="Show dungeons" className="mb-4 flex flex-wrap gap-1.5 text-[13px]">
          {[{ id: null as string | null, label: "All", count: all.length }, ...chips].map((f) => (
            <Link key={f.id ?? "all"} href={hrefWith(sp, { c: row.id, part: "dungeons", show: f.id })} scroll={false} aria-current={show === f.id ? "page" : undefined} className={CHIP(show === f.id)}>
              {f.label} <span className="text-[12px] tabular-nums text-fg-subtle">{f.count}</span>
            </Link>
          ))}
        </nav>
      ) : null}
      <div className="space-y-6">
        <DungeonGrid title="Group dungeons" list={d.group} show={show} unread={`Not read yet. Log out once on ${row.name} with Snapshot 0.9.57 or later.`} done="Story quest done" />
        <DungeonGrid title="Public dungeons" list={d.public} show={show} unread={`No save lists ${row.name}'s achievements yet. Log out once on this character.`} done="Group event done" />
        <div className={`${PANEL} flex max-w-[34rem] items-center gap-3 px-3 py-2.5 text-[13px]`}>
          <HaveMark state={d.arena.done == null ? "unknown" : d.arena.done ? "all" : "none"} size={16} title={d.arena.done == null ? "Not read yet" : d.arena.done ? "Done" : "Not done"} />
          <span className={d.arena.done ? "text-fg-muted" : "text-fg"}>
            {d.arena.name}
            <span className="text-fg-subtle"> · one skill point for the achievement &ldquo;{d.arena.what}&rdquo;</span>
          </span>
        </div>
      </div>
    </>
  );
}

function DungeonGrid({ title, list, show, unread, done }: { title: string; list: DungeonList; show: string | null; unread: string; done: string }) {
  const rows = show ? list.rows.filter((r) => (r.done ? "done" : "left") === show) : list.rows;
  return (
    <section aria-label={title}>
      <h3 className="mb-2 flex items-baseline gap-2 text-[14px] font-medium text-fg">
        {title}
        {list.read ? (
          <span className="text-[13px] font-normal tabular-nums text-fg-muted">
            {list.done} of {list.total}
          </span>
        ) : null}
      </h3>
      {!list.read ? (
        <p className="max-w-[70ch] text-[13px] text-fg-muted">{unread}</p>
      ) : rows.length === 0 ? (
        <p className="text-[13px] text-fg-subtle">{show === "left" ? "None left." : "None yet."}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3 min-[1560px]:grid-cols-4">
          {rows.map((r) => (
            <li key={r.key} className={`${PANEL} flex items-center gap-2.5 px-3 py-1.5`}>
              <HaveMark state={r.done ? "all" : "none"} size={16} title={r.done ? done : "Not done"} />
              <span className="min-w-0 flex-1">
                <span className={`block text-[13px] leading-snug ${r.done ? "text-fg-muted" : "text-fg"}`}>{r.name}</span>
                <span className="block text-[12px] leading-snug text-fg-subtle" title={r.what}>
                  {/* A group event's achievement is nearly always "<dungeon> Group Event"; only a name of its own is worth the room. */}
                  {/ Group Event$/.test(r.what) ? r.zone : `${r.what} · ${r.zone}`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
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
