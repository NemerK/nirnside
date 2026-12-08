"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bell, ChevronLeft, ChevronRight, Plus, Repeat } from "lucide-react";
import { PageFrame, PageHeader, PageScroll } from "@/components/ui";
import { SortableTable } from "@/components/sortable-table";
import { TABLE } from "@/components/companions/table-style";
import { ACTIVITY_KIND_LABEL, addMonths, dayDistance, monthWeeks, notifyWords, raidDays, raidKind, READY_LABEL, type Day } from "@/lib/game/raids";
import type { RaidCalendarData, RaidReading } from "@/lib/party/raids";
import { RaidForm, RaidView } from "./event-modal";
import { ReadyMark, seatLine } from "./ready";
import { PANEL, dayWords, monthWords, weekdayShort, whenWords } from "./words";

const BUTTON = "inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent-soft px-3 py-1.5 text-sm font-medium text-accent transition-colors hover:bg-accent hover:text-accent-fg";
const STEP = "inline-flex h-8 w-8 items-center justify-center rounded-md border border-border text-fg-muted hover:border-border-strong hover:text-fg";

const RAID_FILTERS = [
  { id: "coming", label: "Coming up" },
  { id: "not-ready", label: "Not ready" },
  { id: "trial", label: "Trials" },
  { id: "dungeon", label: "Dungeons" },
  { id: "arena", label: "Arenas" },
  { id: "weekly", label: "Every week" },
  { id: "past", label: "Past" },
];

type Open = { mode: "view" | "edit"; id: string } | { mode: "new"; day: Day } | null;

function byWhen(a: { day: Day; raid: RaidReading }, b: { day: Day; raid: RaidReading }): number {
  return a.day.localeCompare(b.day) || a.raid.raid.time.localeCompare(b.raid.raid.time) || a.raid.raid.title.localeCompare(b.raid.raid.title);
}

/** Why a run is or is not ready, for a title. */
function why(raid: RaidReading): string {
  const checked = raid.seats.filter((s) => s.problem !== "not-linked" && s.problem !== "no-setups");
  return checked.length === 0 ? "" : `${READY_LABEL[raid.state]}: ${checked.map((s) => seatLine(s)).join(" ")}`;
}

/** The character going and the page it brings, in a line. */
function Who({ raid }: { raid: RaidReading }) {
  if (raid.seats.length === 0) return <span className="text-fg-subtle">No character linked</span>;
  return (
    <span className="flex flex-col gap-0.5">
      {raid.seats.map((s, i) => (
        <span key={i} className="min-w-0">
          <span className="text-fg">{s.character?.name ?? "A character no longer here"}</span>
          {s.page ? <span className="text-fg-subtle"> · {s.page.title}</span> : null}
        </span>
      ))}
    </span>
  );
}

/** The next runs, each a card: when, who, ready or not. */
function NextUp({ data, onOpen }: { data: RaidCalendarData; onOpen: (id: string) => void }) {
  const coming = data.raids
    .filter((r) => r.next != null)
    .map((raid) => ({ day: raid.next!, raid }))
    .sort(byWhen)
    .slice(0, 3);
  if (coming.length === 0) return null;
  return (
    <section aria-label="Next up" className="grid grid-cols-1 gap-3 @[36rem]:grid-cols-2 @[52rem]:grid-cols-3">
      {coming.map(({ day, raid }) => (
        <button key={raid.raid.id} type="button" onClick={() => onOpen(raid.raid.id)} title={why(raid) || undefined} className={`${PANEL} group flex flex-col justify-start p-4 text-left transition-colors hover:border-border-strong`}>
          <span className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-[12px] text-fg-subtle">
                {dayWords(day)} at {raid.raid.time} · {dayDistance(day, data.today)}
                {raid.raid.notify.length > 0 ? (
                  <span className="ml-1.5 inline-flex align-middle" role="img" aria-label={`Notifies you ${notifyWords(raid.raid.notify)}`} title={`Notifies you ${notifyWords(raid.raid.notify)}`}>
                    <Bell className="h-3 w-3" aria-hidden />
                  </span>
                ) : null}
              </span>
              <span className="mt-0.5 block text-[16px] font-medium leading-snug text-fg group-hover:text-accent">{raid.raid.title}</span>
            </span>
            <ReadyMark state={raid.state} className="pt-0.5 text-[13px]" />
          </span>
          <span className="mt-3 block border-t border-border/50 pt-3 text-[13px]">
            <Who raid={raid} />
            {raid.state === "not-ready" ? <span className="mt-1 block text-fg-muted">{raid.seats.filter((s) => s.readiness.state === "not-ready").map((s) => seatLine(s)).join(" ")}. Open to see where each piece is.</span> : null}
          </span>
        </button>
      ))}
    </section>
  );
}

/** One month, a week a row. A run is a button on its day; a day's plus adds one there. */
function Month({ data, month, weekStart, onOpen, onAdd }: { data: RaidCalendarData; month: string; weekStart: number; onOpen: (id: string) => void; onAdd: (day: Day) => void }) {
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
      <div role="grid" aria-label={`Runs in ${monthWords(month)}`}>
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
                    <button type="button" onClick={() => onAdd(day)} className="inline-flex h-6 w-6 items-center justify-center rounded-md text-fg-subtle opacity-0 hover:bg-surface-2 hover:text-accent focus-visible:opacity-100 group-hover/day:opacity-100" aria-label={`Add on ${dayWords(day)}`} title={`Add on ${dayWords(day)}`}>
                      <Plus className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                  {raids.map((raid) => (
                    <button
                      key={raid.raid.id}
                      type="button"
                      onClick={() => onOpen(raid.raid.id)}
                      title={`${raid.raid.title}, ${raid.raid.time}${past || !why(raid) ? "" : `. ${why(raid)}`}`}
                      className={`grid grid-cols-[1fr_auto] items-start gap-x-1.5 rounded-md border px-1.5 py-1 text-left text-[12px] leading-snug transition-colors hover:border-accent/60 @[9.5rem]/day:grid-cols-[auto_1fr_auto] ${past ? "border-border/50 text-fg-subtle" : "border-border bg-surface text-fg"}`}
                    >
                      <span className="col-start-1 row-start-1 tabular-nums text-fg-subtle">{raid.raid.time}</span>
                      <span className="col-span-2 row-start-2 min-w-0 [overflow-wrap:anywhere] @[9.5rem]/day:col-span-1 @[9.5rem]/day:col-start-2 @[9.5rem]/day:row-start-1">{raid.raid.title}</span>
                      {past ? null : <ReadyMark state={raid.state} label={false} className="col-start-2 row-start-1 @[9.5rem]/day:col-start-3" />}
                    </button>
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

/** Everything on the calendar, to sort, filter and open. */
function AllRaids({ data, onOpen }: { data: RaidCalendarData; onOpen: (id: string) => void }) {
  if (data.raids.length === 0) return null;
  const rows = data.raids
    .map((raid) => ({ day: raid.next ?? raid.raid.day, raid }))
    // What is coming first, soonest on top; then what is over, latest on top.
    .sort((a, b) => Number(a.raid.next == null) - Number(b.raid.next == null) || (a.raid.next == null ? -byWhen(a, b) : byWhen(a, b)));
  return (
    <section aria-label="Everything on the calendar" className={`${PANEL} overflow-hidden`}>
      <SortableTable
        {...TABLE}
        caption="Everything on the calendar"
        filters={RAID_FILTERS}
        columns={[
          { label: "Run" },
          { label: "Kind" },
          { label: "When", title: "The next time it falls, or when it was" },
          { label: "Character" },
          { label: "Ready", className: "text-right", cellClassName: "text-right", title: "Ready when every piece of the linked page's setups is on the character, at that character's last save" },
        ]}
        rows={rows.map(({ day, raid }) => {
          const r = raid.raid;
          const over = raid.next == null;
          const kind = raidKind(r.title);
          return {
            key: r.id,
            tags: [over ? "past" : "coming", kind, ...(r.repeat === "weekly" ? ["weekly"] : []), ...(!over && raid.state === "not-ready" ? ["not-ready"] : [])],
            text: `${r.title} ${raid.seats.map((s) => `${s.character?.name ?? ""} ${s.page?.title ?? ""}`).join(" ")}`,
            sort: [r.title, ACTIVITY_KIND_LABEL[kind], `${day} ${r.time}`, raid.seats[0]?.character?.name ?? null, over || raid.state === "empty" ? null : ["not-ready", "unknown", "ready"].indexOf(raid.state)],
            cells: [
              <button key="t" type="button" onClick={() => onOpen(r.id)} className={`text-left ${over ? "text-fg-muted" : "text-fg"} hover:text-accent`}>
                {r.title}
              </button>,
              <span key="k" className="text-fg-muted">
                {ACTIVITY_KIND_LABEL[kind]}
              </span>,
              <span key="w" className="whitespace-nowrap text-fg-muted">
                {dayWords(day)}, {r.time}
                {r.repeat === "weekly" ? (
                  <span className="ml-1.5 inline-flex items-center gap-1 text-fg-subtle" title={whenWords(r)}>
                    <Repeat className="h-3 w-3" aria-hidden /> weekly
                  </span>
                ) : null}
                <span className="text-fg-subtle"> · {dayDistance(day, data.today)}</span>
                {r.notify.length > 0 ? (
                  <span className="ml-1.5 inline-flex align-middle text-fg-subtle" role="img" aria-label={`Notifies you ${notifyWords(r.notify)}`} title={`Notifies you ${notifyWords(r.notify)}`}>
                    <Bell className="h-3 w-3" aria-hidden />
                  </span>
                ) : null}
              </span>,
              <Who key="s" raid={raid} />,
              over ? (
                <span key="r" className="text-fg-subtle">
                  Over
                </span>
              ) : raid.state === "empty" ? (
                <span key="r" className="text-fg-subtle" title="No character and Wizard's Wardrobe page linked, so there is no gear to check">
                  –
                </span>
              ) : (
                <button key="r" type="button" onClick={() => onOpen(r.id)} title={why(raid)}>
                  <ReadyMark state={raid.state} />
                </button>
              ),
            ],
          };
        })}
      />
    </section>
  );
}

/**
 * The calendar of raids and dungeons. Adding, changing and looking at a
 * run all happen in a window over the calendar: a run that is not ready
 * opens on where each missing piece is.
 */
export function RaidCalendar({ data, month, weekStart }: { data: RaidCalendarData; month: string; weekStart: number }) {
  const router = useRouter();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const saved = () => {
    setOpen(null);
    router.refresh();
  };
  const view = (id: string) => setOpen({ mode: "view", id });
  const opened = open && open.mode !== "new" ? (data.raids.find((r) => r.raid.id === open.id) ?? null) : null;
  const coming = data.raids.filter((r) => r.next != null);
  const notReady = coming.filter((r) => r.state === "not-ready").length;
  const anyWardrobe = data.characters.some((c) => c.pages.length > 0);

  return (
    <PageFrame>
      <PageHeader
        title="Calendar"
        subtitle={coming.length === 0 ? "Raids and dungeons you plan to run, and whether your Wizard's Wardrobe gear for each is on the character." : `Raids and dungeons: ${coming.length} coming up${notReady > 0 ? `, ${notReady} not ready` : ""}.`}
        action={
          <button type="button" onClick={() => setOpen({ mode: "new", day: data.today })} className={BUTTON}>
            <Plus className="h-4 w-4" aria-hidden /> Add
          </button>
        }
      />
      <PageScroll>
        <div className="@container flex flex-col gap-5 pb-6">
          {data.raids.length === 0 ? (
            <p className="max-w-[72ch] text-[14px] leading-relaxed text-fg-muted">
              Nothing planned yet. Add a trial or a dungeon to a day. Link a character and its Wizard&rsquo;s Wardrobe page if you like, and the calendar shows whether that page&rsquo;s gear is on the character.
            </p>
          ) : (
            <NextUp data={data} onOpen={view} />
          )}
          {!anyWardrobe ? (
            <p className="max-w-[72ch] text-[13px] leading-relaxed text-fg-subtle">
              No character&rsquo;s save has Wizard&rsquo;s Wardrobe setups yet. Builds are made there: open Wizard&rsquo;s Wardrobe on a character in game and log out, and its pages can be linked here.
            </p>
          ) : null}
          <Month data={data} month={month} weekStart={weekStart} onOpen={view} onAdd={(day) => setOpen({ mode: "new", day })} />
          <AllRaids data={data} onOpen={view} />
        </div>
      </PageScroll>
      {open?.mode === "new" ? <RaidForm key={`new:${open.day}`} raid={null} day={open.day} characters={data.characters} onSaved={saved} onClose={close} /> : null}
      {open?.mode === "view" && opened ? <RaidView reading={opened} today={data.today} onEdit={() => setOpen({ mode: "edit", id: opened.raid.id })} onClose={close} /> : null}
      {open?.mode === "edit" && opened ? <RaidForm key={`edit:${opened.raid.id}`} raid={opened.raid} day={opened.raid.day} characters={data.characters} onSaved={saved} onClose={close} /> : null}
    </PageFrame>
  );
}
