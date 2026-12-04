import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Repeat } from "lucide-react";
import { SortableTable } from "@/components/sortable-table";
import { TABLE } from "@/components/companions/table-style";
import { addMonths, dayDistance, monthWeeks, raidDays, READY_LABEL, type Day } from "@/lib/game/raids";
import type { RaidCalendarData, RaidReading } from "@/lib/party/raids";
import { ReadyMark, seatLine, seatState } from "./ready";
import { PANEL, dayWords, monthWords, raidHref, weekdayShort, whenWords } from "./words";

const BUTTON = "inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent-soft px-3 py-1.5 text-sm font-medium text-accent transition-colors hover:bg-accent hover:text-accent-fg";
const STEP = "inline-flex h-8 w-8 items-center justify-center rounded-md border border-border text-fg-muted hover:border-border-strong hover:text-fg";

const RAID_FILTERS = [
  { id: "coming", label: "Coming up" },
  { id: "not-ready", label: "Not ready" },
  { id: "weekly", label: "Every week" },
  { id: "past", label: "Past" },
];

function byWhen(a: { day: Day; raid: RaidReading }, b: { day: Day; raid: RaidReading }): number {
  return a.day.localeCompare(b.day) || a.raid.raid.time.localeCompare(b.raid.raid.time) || a.raid.raid.title.localeCompare(b.raid.raid.title);
}

/** Who is going, each with their own tick box. */
function Seats({ raid }: { raid: RaidReading }) {
  if (raid.seats.length === 0) return <span className="text-fg-subtle">No one assigned yet</span>;
  return (
    <ul className="flex flex-col gap-1">
      {raid.seats.map((s, i) => (
        <li key={i} className="flex items-center justify-between gap-3">
          <span className="min-w-0">
            <span className="text-fg">{s.character?.name ?? "A character no longer here"}</span>
            {s.page ? <span className="text-fg-subtle"> · {s.page.title}</span> : null}
          </span>
          <ReadyMark state={seatState(s)} label={false} title={`${READY_LABEL[seatState(s)]}: ${seatLine(s)}`} />
        </li>
      ))}
    </ul>
  );
}

/** The next raids, each a card: when, who, ready or not. */
function NextUp({ data }: { data: RaidCalendarData }) {
  const coming = data.raids
    .filter((r) => r.next != null)
    .map((raid) => ({ day: raid.next!, raid }))
    .sort(byWhen)
    .slice(0, 3);
  if (coming.length === 0) return null;
  return (
    <section aria-label="Next raids" className="grid grid-cols-1 gap-3 @[36rem]:grid-cols-2 @[52rem]:grid-cols-3">
      {coming.map(({ day, raid }) => (
        <Link key={raid.raid.id} href={raidHref(raid.raid.id)} className={`${PANEL} group block p-4 transition-colors hover:border-border-strong`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[12px] text-fg-subtle">
                {dayWords(day)} at {raid.raid.time} · {dayDistance(day, data.today)}
              </div>
              <div className="mt-0.5 text-[16px] font-medium leading-snug text-fg group-hover:text-accent">{raid.raid.title}</div>
            </div>
            <ReadyMark state={raid.state} className="pt-0.5 text-[13px]" />
          </div>
          <div className="mt-3 border-t border-border/50 pt-3 text-[13px]">
            <Seats raid={raid} />
          </div>
        </Link>
      ))}
    </section>
  );
}

/** One month, a week a row. A raid is a link on its day; a day's plus adds one there. */
function Month({ data, month, weekStart }: { data: RaidCalendarData; month: string; weekStart: number }) {
  const weeks = monthWeeks(month, weekStart);
  const [from, to] = [weeks[0][0], weeks.at(-1)!.at(-1)!];
  const byDay = new Map<Day, RaidReading[]>();
  for (const raid of data.raids) {
    for (const day of raidDays(raid.raid, from, to)) byDay.set(day, [...(byDay.get(day) ?? []), raid]);
  }
  for (const list of byDay.values()) list.sort((a, b) => a.raid.time.localeCompare(b.raid.time));
  const thisMonth = data.today.slice(0, 7);
  return (
    <section aria-label={monthWords(month)} className={`${PANEL} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="text-[17px] font-medium text-fg">{monthWords(month)}</h2>
        <div className="flex items-center gap-2">
          {month !== thisMonth ? (
            <Link href="/raids" className="px-2 text-[13px] text-fg-muted hover:text-fg">
              This month
            </Link>
          ) : null}
          <Link href={`/raids?month=${addMonths(month, -1)}`} className={STEP} aria-label={`Previous month, ${monthWords(addMonths(month, -1))}`} title={monthWords(addMonths(month, -1))}>
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </Link>
          <Link href={`/raids?month=${addMonths(month, 1)}`} className={STEP} aria-label={`Next month, ${monthWords(addMonths(month, 1))}`} title={monthWords(addMonths(month, 1))}>
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
      <div role="grid" aria-label={`Raids in ${monthWords(month)}`}>
        <div role="row" className="grid grid-cols-7 border-b border-border/60 text-[12px] text-fg-subtle">
          {weeks[0].map((day) => (
            <div key={day} role="columnheader" className="px-2.5 py-1.5">
              {weekdayShort(day)}
            </div>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0]} role="row" className="grid grid-cols-7 border-b border-border/40 last:border-0">
            {week.map((day) => {
              const raids = byDay.get(day) ?? [];
              const inMonth = day.startsWith(month);
              const today = day === data.today;
              const past = day < data.today;
              return (
                <div key={day} role="gridcell" className={`group/day @container/day relative flex min-h-[6.25rem] min-w-0 flex-col gap-1 border-r border-border/40 p-1.5 last:border-r-0 ${inMonth ? "" : "bg-surface-2/30"} ${today ? "bg-accent-soft/40" : ""}`}>
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[12px] tabular-nums ${today ? "bg-accent font-medium text-accent-fg" : inMonth ? "text-fg-muted" : "text-fg-subtle/70"}`} aria-label={today ? `${dayWords(day)}, today` : dayWords(day)}>
                      {Number(day.slice(8))}
                    </span>
                    <Link href={`/raids/new?day=${day}`} className="inline-flex h-6 w-6 items-center justify-center rounded-md text-fg-subtle opacity-0 hover:bg-surface-2 hover:text-accent focus-visible:opacity-100 group-hover/day:opacity-100" aria-label={`Add a raid on ${dayWords(day)}`} title={`Add a raid on ${dayWords(day)}`}>
                      <Plus className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                  </div>
                  {raids.map((raid) => (
                    <Link
                      key={raid.raid.id}
                      href={raidHref(raid.raid.id)}
                      title={`${raid.raid.title}, ${raid.raid.time}: ${READY_LABEL[raid.state]}`}
                      className={`grid grid-cols-[1fr_auto] items-start gap-x-1.5 rounded-md border px-1.5 py-1 text-[12px] leading-snug transition-colors hover:border-accent/60 @[9.5rem]/day:grid-cols-[auto_1fr_auto] ${past ? "border-border/50 text-fg-subtle" : "border-border bg-surface text-fg"}`}
                    >
                      <span className="col-start-1 row-start-1 tabular-nums text-fg-subtle">{raid.raid.time}</span>
                      <span className="col-span-2 row-start-2 min-w-0 [overflow-wrap:anywhere] @[9.5rem]/day:col-span-1 @[9.5rem]/day:col-start-2 @[9.5rem]/day:row-start-1">{raid.raid.title}</span>
                      {past ? null : <ReadyMark state={raid.state} label={false} className="col-start-2 row-start-1 @[9.5rem]/day:col-start-3" />}
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Every raid on the calendar, to sort, filter and open. */
function AllRaids({ data }: { data: RaidCalendarData }) {
  if (data.raids.length === 0) return null;
  const rows = data.raids
    .map((raid) => ({ day: raid.next ?? raid.raid.day, raid }))
    // What is coming first, soonest on top; then what is over, latest on top.
    .sort((a, b) => Number(a.raid.next == null) - Number(b.raid.next == null) || (a.raid.next == null ? -byWhen(a, b) : byWhen(a, b)));
  return (
    <section aria-label="All raids" className={`${PANEL} overflow-hidden`}>
      <SortableTable
        {...TABLE}
        caption="All raids"
        filters={RAID_FILTERS}
        columns={[
          { label: "Raid" },
          { label: "When", title: "The next time it falls, or when it was" },
          { label: "Who is going" },
          { label: "Ready", className: "text-right", cellClassName: "text-right", title: "Ready when every linked setup's gear is on its character, at that character's last save" },
        ]}
        rows={rows.map(({ day, raid }) => {
          const r = raid.raid;
          const over = raid.next == null;
          return {
            key: r.id,
            tags: [over ? "past" : "coming", ...(r.repeat === "weekly" ? ["weekly"] : []), ...(!over && raid.state === "not-ready" ? ["not-ready"] : [])],
            text: `${r.title} ${raid.seats.map((s) => s.character?.name ?? "").join(" ")}`,
            sort: [r.title, `${day} ${r.time}`, raid.seats.length, ["not-ready", "unknown", "empty", "ready"].indexOf(raid.state)],
            cells: [
              <Link key="t" href={raidHref(r.id)} className={over ? "text-fg-muted hover:text-accent" : "text-fg hover:text-accent"}>
                {r.title}
              </Link>,
              <span key="w" className="whitespace-nowrap text-fg-muted">
                {dayWords(day)}, {r.time}
                {r.repeat === "weekly" ? (
                  <span className="ml-1.5 inline-flex items-center gap-1 text-fg-subtle" title={whenWords(r)}>
                    <Repeat className="h-3 w-3" aria-hidden /> weekly
                  </span>
                ) : null}
                <span className="text-fg-subtle"> · {dayDistance(day, data.today)}</span>
              </span>,
              <div key="s" className="min-w-[12rem] max-w-[24rem]">
                <Seats raid={raid} />
              </div>,
              over ? (
                <span key="r" className="text-fg-subtle">
                  Over
                </span>
              ) : (
                <ReadyMark key="r" state={raid.state} />
              ),
            ],
          };
        })}
      />
    </section>
  );
}

export function RaidCalendar({ data, month, weekStart }: { data: RaidCalendarData; month: string; weekStart: number }) {
  const anyWardrobe = data.characters.some((c) => c.pages.length > 0);
  return (
    <div className="@container flex flex-col gap-5 pb-6">
      {data.raids.length === 0 ? (
        <p className="max-w-[72ch] text-[14px] leading-relaxed text-fg-muted">
          Nothing planned yet. Add a raid, say who is going and which Wizard&rsquo;s Wardrobe page they bring, and Nirnside says whether that gear is on the character.
        </p>
      ) : (
        <NextUp data={data} />
      )}
      {!anyWardrobe ? (
        <p className="max-w-[72ch] text-[13px] leading-relaxed text-fg-subtle">
          No character&rsquo;s save has Wizard&rsquo;s Wardrobe setups yet. Builds are made there: open Wizard&rsquo;s Wardrobe on a character in game and log out, and its pages can be linked to a raid here.
        </p>
      ) : null}
      <Month data={data} month={month} weekStart={weekStart} />
      <AllRaids data={data} />
    </div>
  );
}

export function AddRaidLink({ day }: { day?: Day }) {
  return (
    <Link href={day ? `/raids/new?day=${day}` : "/raids/new"} className={BUTTON}>
      <Plus className="h-4 w-4" aria-hidden /> Add a raid
    </Link>
  );
}
