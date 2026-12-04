import Link from "next/link";
import { Meter } from "@/components/gauges";
import { HaveMark } from "@/components/have";
import { SortableTable } from "@/components/sortable-table";
import { TABLE } from "@/components/companions/table-style";
import type { SkillPointSource } from "@/lib/game/skill-points";
import type { SkyshardPageData } from "@/lib/party/skyshards";
import { haveState } from "@/lib/ui/have";
import { PANEL, skillPointsHref } from "./parts";
import { Ago } from "@/components/live-time";

const ROSTER_FILTERS = [
  { id: "left", label: "Skyshards left" },
  { id: "done", label: "All absorbed" },
  { id: "unread", label: "Not read yet", title: "No logout with Snapshot 0.9.57 or later on this character" },
];

/**
 * Skill points for the whole roster: one row a character. A name opens
 * that character's own Skill points pages, and a figure opens the part it
 * counts (their skyshards, quests, group or public dungeons).
 */
export function SkyshardBoard({ data }: { data: SkyshardPageData }) {
  if (data.rows.length === 0) {
    return <p className="max-w-[70ch] text-[14px] leading-relaxed text-fg-muted">No characters yet. Log one out in game with the Nirnside Snapshot addon on.</p>;
  }
  const read = data.rows.filter((r) => r.reading.known);
  return (
    <section aria-label="Characters" className="pb-6">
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
            const source = (id: SkillPointSource["id"]) => row.points.sources.find((x) => x.id === id);
            const [quests, group, open] = [source("quests"), source("group"), source("public")];
            const figure = (key: string, part: "quests" | "group" | "public", s: SkillPointSource | undefined) =>
              s?.points != null ? (
                <Link key={key} href={skillPointsHref(row.id, part)} className="text-fg hover:text-accent">
                  {s.points}
                  <span className="text-fg-subtle"> / {s.of}</span>
                </Link>
              ) : (
                <span key={key} className="text-fg-subtle">–</span>
              );
            return {
              key: row.id,
              tags: [!r.known ? "unread" : r.absorbed >= r.total ? "done" : "left"],
              text: row.name,
              sort: [row.name, row.points.earned, row.unspent, r.known ? r.absorbed : null, quests?.points ?? null, group?.points ?? null, open?.points ?? null, row.lastSeen == null ? null : -row.lastSeen],
              cells: [
                <Link key="n" href={skillPointsHref(row.id)} className="whitespace-nowrap text-fg hover:text-accent">
                  {row.name}
                </Link>,
                <span key="e" className={row.points.earned != null ? "text-fg" : "text-fg-subtle"}>{row.points.earned ?? "–"}</span>,
                <span key="u" className={row.unspent ? "text-fg" : "text-fg-subtle"}>{row.unspent ?? "–"}</span>,
                r.known ? (
                  <Link key="s" href={skillPointsHref(row.id, "skyshards")} className="group flex min-w-[7.5rem] items-center gap-2.5">
                    <HaveMark state={haveState(r.absorbed, r.total)} have={r.absorbed} total={r.total} size={16} title={`${r.absorbed} of ${r.total} absorbed`} />
                    <span className="whitespace-nowrap tabular-nums text-fg group-hover:text-accent">
                      {r.absorbed}
                      <span className="text-fg-subtle"> / {r.total}</span>
                    </span>
                    <Meter value={r.absorbed} max={r.total} className="h-1 min-w-10 flex-1" />
                  </Link>
                ) : (
                  <span key="s" className="flex items-center gap-2 text-fg-subtle">
                    <HaveMark state="unknown" size={16} title="Not read yet" /> Not read yet
                  </span>
                ),
                figure("q", "quests", quests),
                figure("g", "group", group),
                figure("p", "public", open),
                <span key="l">{row.lastSeen ? <Ago at={row.lastSeen} /> : "–"}</span>,
              ],
            };
          })}
        />
      </div>
      {!data.listed ? (
        <p className="mt-2 max-w-[80ch] text-[12px] leading-relaxed text-fg-subtle">
          No save has listed the game&apos;s skyshards yet. Update the Nirnside Snapshot addon to 0.9.57 or later and log out once: the zones and hints come from that one
          logout.
        </p>
      ) : null}
      {read.length < data.rows.length ? (
        <p className="mt-2 max-w-[80ch] text-[12px] leading-relaxed text-fg-subtle">
          Skyshards and completed quests are each character&apos;s own, so a character shows them here after one logout with Snapshot 0.9.57 or later.{" "}
          {data.rows.length - read.length} of {data.rows.length} still to log in. Public dungeons come from achievements, which every save already has.
        </p>
      ) : null}
    </section>
  );
}
