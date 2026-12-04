import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Meter } from "@/components/gauges";
import { CheckBox, checkState } from "@/components/check-box";
import { HaveMark } from "@/components/have";
import { DUNGEON_FILTERS, SKILL_QUEST_FILTERS, type DungeonList, type SkillPointQuestGroup, type SkillPointSource } from "@/lib/game/skill-points";
import { SKYSHARD_ZONE_FILTERS, skyshardZoneTags, type ShardState, type SkyshardZoneReading } from "@/lib/game/skyshards";
import type { SkyshardRow } from "@/lib/party/skyshards";
import { haveState } from "@/lib/ui/have";
import { PANEL, skillPointPart, type SkillPointPart } from "./parts";
import { Ago } from "@/components/live-time";

type Params = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

const SHARD_WORD: Record<ShardState, string> = { absorbed: "Absorbed", seen: "Seen, not absorbed", missing: "Not found" };

/** The sources that open a list of their own, and the title that list carries. */
const PART_OF: Partial<Record<SkillPointSource["id"], SkillPointPart>> = { skyshards: "skyshards", quests: "quests", group: "group", public: "public" };
const PART_TITLE: Record<SkillPointPart, string> = { skyshards: "Skyshards", quests: "Quests", group: "Group dungeons", public: "Public dungeons" };

/** Columns by the list's own width: two from 480px, three from 720px, four only when each would still be 380px wide. */
const COLUMNS = "grid-cols-1 @[30rem]:grid-cols-2 @[45rem]:grid-cols-3 @[96rem]:grid-cols-4";

const CHIP = (on: boolean) => `inline-flex items-baseline gap-1.5 rounded-md border px-2.5 py-1 ${on ? "border-accent/50 bg-accent-soft text-fg" : "border-border text-fg-muted hover:text-fg"}`;

/**
 * One character's skill points. Down the side is the ledger: the game's
 * own total, then every source and what it gave, adding up to that total.
 * A source with a list behind it (skyshards, quests, group and public
 * dungeons) is a link, and its list fills the rest of the page.
 *
 * `base` is this page's address in the look it is drawn in; `stickyTop`
 * is where the ledger rests while the list scrolls.
 */
export function SkillPointsCharacter({ row, listed, sp, base, stickyTop = "lg:top-0" }: { row: SkyshardRow; listed: boolean; sp: Params; base: string; stickyTop?: string }) {
  const part = skillPointPart(str(sp.part));
  const show = str(sp.show) || null;
  const href = (to: SkillPointPart, filter?: string | null) => {
    const q = new URLSearchParams();
    if (to !== "skyshards") q.set("part", to);
    if (filter) q.set("show", filter);
    const query = q.toString();
    return query ? `${base}?${query}` : base;
  };
  return (
    <div className="grid items-start gap-5 pb-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <Ledger row={row} part={part} href={href} stickyTop={stickyTop} />
      {/* The lists count their columns from their own width (COLUMNS), since each look leaves them a different one. */}
      <div className="@container min-w-0">
        {part === "quests" ? (
          <Quests row={row} show={show} href={(f) => href("quests", f)} />
        ) : part === "group" ? (
          <Dungeons
            title={PART_TITLE.group}
            lead="A group dungeon gives a skill point for its story quest. Each shows the dungeon, the quest and the zone."
            list={row.points.dungeons.group}
            show={show}
            href={(f) => href("group", f)}
            unread={`Not read yet. Log out once on ${row.name} with Snapshot 0.9.57 or later.`}
            done="Story quest done"
          />
        ) : part === "public" ? (
          <Dungeons
            title={PART_TITLE.public}
            lead="A public dungeon gives a skill point for its group event, which the game keeps as an achievement on the character."
            list={row.points.dungeons.public}
            show={show}
            href={(f) => href("public", f)}
            unread={`No save lists ${row.name}'s achievements yet. Log out once on this character.`}
            done="Group event done"
          />
        ) : (
          <Zones row={row} listed={listed} show={show} href={(f) => href("skyshards", f)} />
        )}
      </div>
    </div>
  );
}

/** The game's total, then each source as a line of the sum. Lines with a list behind them are the page's navigation. */
function Ledger({ row, part, href, stickyTop }: { row: SkyshardRow; part: SkillPointPart; href: (to: SkillPointPart) => string; stickyTop: string }) {
  const p = row.points;
  const arena = p.dungeons.arena;
  return (
    <nav aria-label={`${row.name}'s skill points`} className={`${PANEL} p-2 lg:sticky ${stickyTop}`}>
      <div className="px-2 pb-3 pt-2" title="Spent plus unspent, as the game counts them">
        <p className="text-[12px] text-fg-muted">Skill points earned</p>
        <p className="mt-0.5 text-[30px] leading-none tabular-nums text-fg">{p.earned ?? "–"}</p>
        <p className="mt-1.5 text-[12px] text-fg-subtle">
          {p.earned != null ? `the game's count${row.unspent ? `, ${row.unspent} unspent` : ""}` : `not read yet${row.unspent != null ? `; ${row.unspent} unspent` : ""}`}
          {row.lastSeen ? (
            <>
              {" "}
              · saved <Ago at={row.lastSeen} />
            </>
          ) : null}
        </p>
      </div>
      <p className="border-t border-border px-2 pb-1 pt-2.5 text-[12px] text-fg-subtle">Where they came from</p>
      <ul>
        {p.sources.map((s) => {
          const to = PART_OF[s.id];
          const on = to === part;
          const body = (
            <>
              <span className="flex items-baseline justify-between gap-2 text-[13px]">
                <span className={on ? "text-fg" : to ? "text-fg" : "text-fg-muted"}>{s.label}</span>
                <span className="flex shrink-0 items-center gap-1 tabular-nums text-fg">
                  <span>
                    {s.points ?? "–"}
                    {s.of != null ? <span className="text-fg-subtle"> / {s.of}</span> : null}
                  </span>
                  {/* Lines that open a list carry a chevron; the others keep its room so the figures line up. */}
                  <ChevronRight className={`h-3.5 w-3.5 ${to ? (on ? "text-fg" : "text-fg-subtle") : "invisible"}`} aria-hidden />
                </span>
              </span>
              {to && s.points != null && s.of ? <Meter value={s.points} max={s.of} label={`${s.label}: ${s.points} of ${s.of}`} className="mt-1 h-[3px]" /> : null}
            </>
          );
          return (
            <li key={s.id}>
              {to ? (
                <Link href={href(to)} scroll={false} aria-current={on ? "page" : undefined} className={`block rounded-lg px-2 py-1.5 ${on ? "bg-accent-soft" : "hover:bg-surface-2"}`}>
                  {body}
                </Link>
              ) : (
                <div className="px-2 py-1.5" title={s.id === "arena" ? `One skill point for the achievement "${arena.what}"` : s.id === "rank" ? "One skill point for each Alliance War rank" : undefined}>
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-1 border-t border-border px-2 pb-1.5 pt-2.5">
        <p className="flex items-baseline justify-between gap-2 text-[13px]">
          <span className="text-fg-muted">Not placed</span>
          <span className="mr-[1.125rem] tabular-nums text-fg">{p.unplaced ?? "–"}</span>
        </p>
        <p className="mt-1 text-[12px] leading-snug text-fg-subtle">
          {p.unplaced == null
            ? "Shown once the game's total and every line above are read."
            : p.unplaced === 0
              ? "Every point is accounted for."
              : p.unplaced < 0
                ? "The lines add up to more than the game's total, so a list counts something that gave this character no point."
                : "Points no list accounts for. The Folium Discognitum (2, a reward choice in the Mages Guild's last quest) and a skipped tutorial are not in any save."}
        </p>
      </div>
    </nav>
  );
}

function Head({ title, count, children }: { title: string; count?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-3">
      <h2 className="flex items-baseline gap-2.5 text-[17px] font-medium text-fg">
        {title}
        {count ? <span className="text-[13px] font-normal tabular-nums text-fg-muted">{count}</span> : null}
      </h2>
      {children ? <p className="mt-1 max-w-[80ch] text-[12px] leading-relaxed text-fg-subtle">{children}</p> : null}
    </header>
  );
}

function Chips({ label, chips, show, all, href }: { label: string; chips: { id: string; label: string; count: number; title?: string }[]; show: string | null; all: number; href: (filter: string | null) => string }) {
  if (chips.length === 0) return null;
  return (
    <nav aria-label={label} className="mb-3 flex flex-wrap gap-1.5 text-[13px]">
      {[{ id: null as string | null, label: "All", count: all, title: undefined as string | undefined }, ...chips].map((f) => (
        <Link key={f.id ?? "all"} href={href(f.id)} scroll={false} title={f.title} aria-current={show === f.id ? "page" : undefined} className={CHIP(show === f.id)}>
          {f.label} <span className="text-[12px] tabular-nums text-fg-subtle">{f.count}</span>
        </Link>
      ))}
    </nav>
  );
}

function Zones({ row, listed, show: wanted, href }: { row: SkyshardRow; listed: boolean; show: string | null; href: (filter: string | null) => string }) {
  const r = row.reading;
  if (!listed) {
    return (
      <>
        <Head title="Skyshards" />
        <p className="max-w-[70ch] text-[13px] text-fg-muted">
          No save has listed the game&apos;s skyshards yet. Update the Nirnside Snapshot addon to 0.9.57 or later and log out once: the zones and hints come from that one logout.
        </p>
      </>
    );
  }
  if (!r.known) {
    return (
      <>
        <Head title="Skyshards" />
        <p className="max-w-[70ch] text-[13px] text-fg-muted">Not read yet. Log out once on {row.name} with Snapshot 0.9.57 or later.</p>
      </>
    );
  }
  const chips = SKYSHARD_ZONE_FILTERS.map((f) => ({ ...f, count: r.zones.filter((z) => skyshardZoneTags(z).includes(f.id)).length })).filter((f) => f.count > 0);
  const show = chips.find((f) => f.id === wanted)?.id ?? null;
  const zones = show ? r.zones.filter((z) => skyshardZoneTags(z).includes(show)) : r.zones;
  return (
    <>
      <Head title="Skyshards" count={`${r.absorbed} of ${r.total}`}>
        They made {r.points} of {r.pointsTotal} skill points{r.toNextPoint > 0 ? `; ${r.toNextPoint} more to the next` : ""}. {r.zonesComplete} of {r.zones.length} zones complete. Open a zone for
        the game&apos;s hint to each skyshard; what is left comes first.
      </Head>
      <Chips label="Show zones" chips={chips} show={show} all={r.zones.length} href={href} />
      <ul className={`grid items-start gap-2 ${COLUMNS}`}>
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
          <li key={s.id} className="flex items-start justify-between gap-3 text-[13px] leading-snug">
            <span className={s.state === "absorbed" ? "text-fg-subtle" : "text-fg"}>
              {s.hint ?? "The game gives no hint for this one."}
              {s.state === "seen" ? <span className="text-fg-subtle"> · seen, not absorbed</span> : null}
            </span>
            <CheckBox state={s.state === "absorbed" ? "done" : "open"} title={SHARD_WORD[s.state]} className="mt-0.5" />
          </li>
        ))}
      </ul>
    </details>
  );
}

function Quests({ row, show: wanted, href }: { row: SkyshardRow; show: string | null; href: (filter: string | null) => string }) {
  const p = row.points;
  const source = p.sources.find((s) => s.id === "quests");
  if (!p.questsRead) {
    return (
      <>
        <Head title="Quests" />
        <p className="max-w-[70ch] text-[13px] text-fg-muted">Not read yet. Log out once on {row.name} with Snapshot 0.9.57 or later.</p>
      </>
    );
  }
  const tagsOf = (g: SkillPointQuestGroup) => (g.total <= 0 ? [] : [g.done >= g.total ? "done" : "left"]);
  const chips = SKILL_QUEST_FILTERS.map((f) => ({ ...f, count: p.groups.filter((g) => tagsOf(g).includes(f.id)).length })).filter((f) => f.count > 0);
  const show = chips.find((f) => f.id === wanted)?.id ?? null;
  const groups = show ? p.groups.filter((g) => tagsOf(g).includes(show)) : p.groups;
  return (
    <>
      <Head title="Quests" count={source ? `${source.points} of ${source.of}` : undefined}>
        The quests that reward a skill point (main quest, zone stories and the guilds), checked by quest id against what {row.name} has completed. Open a zone for its quests.
      </Head>
      <Chips label="Show quests" chips={chips} show={show} all={p.groups.length} href={href} />
      <ul className={`grid items-start gap-2 ${COLUMNS}`}>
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
                  <li key={`${q.id}-${q.name}`} className="flex items-start justify-between gap-3 text-[13px] leading-snug">
                    <span className={q.done ? "text-fg-subtle" : "text-fg"}>
                      {q.name}
                      {q.note ? <span className="text-fg-subtle"> · {q.note}</span> : null}
                    </span>
                    <CheckBox state={checkState(q.done)} title={q.done == null ? "The save cannot say" : q.done ? "Done" : "Not done"} className="mt-0.5" />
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

/** One kind of dungeon, every one of them a tile; what is left comes first. */
function Dungeons({ title, lead, list, show: wanted, href, unread, done }: { title: string; lead: string; list: DungeonList; show: string | null; href: (filter: string | null) => string; unread: string; done: string }) {
  if (!list.read) {
    return (
      <>
        <Head title={title} />
        <p className="max-w-[70ch] text-[13px] text-fg-muted">{unread}</p>
      </>
    );
  }
  const chips = DUNGEON_FILTERS.map((f) => ({ ...f, count: list.rows.filter((r) => (r.done ? "done" : "left") === f.id).length })).filter((f) => f.count > 0);
  const show = chips.find((f) => f.id === wanted)?.id ?? null;
  const rows = show ? list.rows.filter((r) => (r.done ? "done" : "left") === show) : list.rows;
  return (
    <>
      <Head title={title} count={`${list.done} of ${list.total}`}>
        {lead}
      </Head>
      <Chips label={`Show ${title.toLowerCase()}`} chips={chips} show={show} all={list.rows.length} href={href} />
      <ul className={`grid gap-1.5 ${COLUMNS}`}>
        {rows.map((r) => (
          <li key={r.key} className={`${PANEL} flex items-center justify-between gap-3 px-3 py-1.5`}>
            <span className="min-w-0">
              <span className={`block text-[13px] leading-snug ${r.done ? "text-fg-muted" : "text-fg"}`}>{r.name}</span>
              <span className="block text-[12px] leading-snug text-fg-subtle" title={r.what}>
                {/* A group event's achievement is nearly always "<dungeon> Group Event"; only a name of its own is worth the room. */}
                {/ Group Event$/.test(r.what) ? r.zone : `${r.what} · ${r.zone}`}
              </span>
            </span>
            <CheckBox state={checkState(r.done)} title={r.done ? done : "Not done"} />
          </li>
        ))}
      </ul>
    </>
  );
}
