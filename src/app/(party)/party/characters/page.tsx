import Link from "next/link";
import { Droplet, Moon } from "lucide-react";
import { PageHead } from "@/components/party/page-head";
import { SortableTable } from "@/components/sortable-table";
import { GameIcon } from "@/components/game-icon";
import { classColor, classIcon } from "@/lib/classes";
import { ALLIANCE_ACCENT, formatNumber } from "@/lib/format";
import { compareLines, lightSubjects, roster } from "@/lib/party/data";
import { SubTabs } from "@/components/party/sub-tabs";
import { ProgressGrid } from "@/components/progress/progress-grid";
import { listGoals } from "@/lib/db/goals";
import { ROSTER_PLAN_LEAD, RosterPlan } from "@/components/plan/roster-plan";
import { listAssignments, listRoles } from "@/lib/db/roles";
import { filterCharacters, filterChoices, filtersFromParams, rolesForCharacter } from "@/lib/roles/filter";
import { RoleMarks } from "@/components/role-badge";
import { RosterFilters } from "@/components/party/roster-filters";
import { buildLineGrid } from "@/lib/progress/grid";
import { skillsDoneLookup } from "@/lib/party/skills-done";
import { getPreferences } from "@/lib/prefs/store";
import { account, rosterRows, ROSTER_FILTERS, rosterTags } from "@/lib/party/overview";
import { skyshardTallies, type SkyshardTally } from "@/lib/party/skyshards";
import { Ago } from "@/components/live-time";

type View = "cards" | "table" | "plan" | "skills";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

function RosterTable({ ids }: { ids: Set<string> }) {
  const rows = rosterRows(account()).filter((r) => ids.has(r.id));
  return (
    <div className="party-module overflow-hidden p-0">
      <div className="max-h-[calc(100dvh-13rem)] overflow-auto">
        <SortableTable
          caption="Characters"
          filters={ROSTER_FILTERS}
          toolsClassName="px-5 py-3"
          className="w-full text-[13px]"
          headClassName="sticky top-0 z-10 bg-surface text-left text-[12px] text-fg-subtle"
          headRowClassName="border-b border-border [&>th]:px-3 [&>th]:py-2 [&>th]:font-normal [&>th:first-child]:pl-5 [&>th:last-child]:pr-5"
          bodyRowClassName="border-b border-border/50 last:border-0 hover:bg-surface-2/40 [&>td]:px-3 [&>td]:py-2 [&>td:first-child]:pl-5 [&>td:last-child]:pr-5"
          columns={[
            { label: "Character" },
            { label: "Class" },
            { label: "CP / level", num: true, className: "text-right", cellClassName: "text-right tabular-nums text-fg-muted" },
            { label: "Gold", num: true, className: "text-right", cellClassName: "text-right tabular-nums text-fg-muted" },
            { label: "Today's dailies", title: "Sort by dailies still to do today" },
            { label: "Research", title: "Sort by research finished, then idle slots" },
            { label: "Skyshards", num: true, className: "text-right", cellClassName: "text-right tabular-nums", title: "Skyshards absorbed, of every one in the game" },
            { label: "Last logout", num: true, className: "text-right", cellClassName: "text-right text-fg-subtle" },
          ]}
          rows={rows.map((r) => ({
            key: r.id,
            tags: rosterTags(r),
            text: `${r.name} ${r.className} ${r.race} ${r.alliance}`,
            sort: [
              r.name,
              r.className,
              r.level >= 50 ? 50 + r.championPoints : r.level,
              r.gold,
              r.dailies && r.dailies.total > 0 ? r.dailies.total - r.dailies.done : null,
              r.research ? r.research.finished * 100 + r.research.idle : null,
              r.skyshards?.absorbed ?? null,
              r.lastSeen == null ? null : -r.lastSeen,
            ],
            cells: [
              <Link key="name" href={`/party/c/${encodeURIComponent(r.id)}`} className="text-fg hover:text-accent">
                {r.name}
              </Link>,
              <span key="class" style={{ color: classColor(r.className) ?? undefined }}>
                {r.className}
              </span>,
              r.level >= 50 ? formatNumber(r.championPoints) : `Lv ${r.level}`,
              r.gold == null ? "—" : formatNumber(r.gold),
              !r.dailies ? (
                <span key="d" className="text-fg-subtle">Not since reset</span>
              ) : r.dailies.total === 0 ? (
                <span key="d" className="text-fg-subtle">—</span>
              ) : (
                <Link key="d" href="/party/dailies" className={r.dailies.done >= r.dailies.total ? "text-ok" : "text-fg hover:text-accent"}>
                  {r.dailies.done}/{r.dailies.total} done
                </Link>
              ),
              !r.research ? (
                <span key="r" className="text-fg-subtle">—</span>
              ) : r.research.finished > 0 || r.research.idle > 0 ? (
                <Link key="r" href={`/party/c/${encodeURIComponent(r.id)}/crafting`} className="hover:underline">
                  {r.research.finished > 0 ? <span className="text-ok">{r.research.finished} finished</span> : null}
                  {r.research.finished > 0 && r.research.idle > 0 ? <span className="text-fg-subtle"> · </span> : null}
                  {r.research.idle > 0 ? <span className="text-accent">{r.research.idle} idle</span> : null}
                </Link>
              ) : (
                <span key="r" className="text-fg-subtle">All slots busy</span>
              ),
              r.skyshards ? (
                <Link key="s" href={`/party/c/${encodeURIComponent(r.id)}/points`} className="text-fg hover:text-accent">
                  {r.skyshards.absorbed}
                  <span className="text-fg-subtle"> / {r.skyshards.total}</span>
                </Link>
              ) : (
                <span key="s" className="text-fg-subtle" title="No logout with Snapshot 0.9.57 or later on this character">—</span>
              ),
              r.lastSeen == null ? "not yet" : <Ago key="seen" at={r.lastSeen} />,
            ],
          }))}
        />
      </div>
    </div>
  );
}

/** A card's skyshards: the count and a hairline of how far along, or that no save has listed them. */
function SkyshardLine({ tally }: { tally: SkyshardTally | null }) {
  if (!tally) {
    return (
      <span className="mt-1 block text-[12px] text-fg-subtle" title="No logout with Snapshot 0.9.57 or later on this character">
        Skyshards not read yet
      </span>
    );
  }
  return (
    <span className="mt-1 flex items-center gap-2 text-[12px] text-fg-subtle">
      <span className="whitespace-nowrap">
        Skyshards{" "}
        <span className="tabular-nums text-fg-muted">
          {tally.absorbed} / {tally.total}
        </span>
      </span>
      <span className="h-[3px] min-w-0 max-w-16 flex-1 overflow-hidden rounded-full bg-meter-track" aria-hidden>
        <span className="block h-full rounded-full bg-meter" style={{ width: `${tally.total > 0 ? (tally.absorbed / tally.total) * 100 : 0}%` }} />
      </span>
    </span>
  );
}

function SkillGrid({ ids }: { ids: string[] }) {
  const characters = roster();
  const subjects = lightSubjects();
  const { lines, lineIndex } = compareLines(characters);
  const goals = safe(() => listGoals(), []);
  const roles = safe(() => listRoles(), []).map((r) => ({ id: r.id, name: r.name }));
  const grid = buildLineGrid({ subjects, lines, lineIndex, goals, skillsDone: safe(() => skillsDoneLookup(), undefined), planTicks: safe(() => getPreferences().planTicks, false) });
  // The grid scrolls inside the screen, so line and character names stay in view.
  return (
    <div className="flex flex-col" style={{ height: "calc(100dvh - 12.5rem)" }}>
      <ProgressGrid grid={grid} goals={goals} roles={roles} showIds={ids} />
    </div>
  );
}

export const dynamic = "force-dynamic";

/** Everyone on the account. Pick one to open their own pages. */
export default async function CharactersPage({ searchParams }: PageProps<"/party/characters">) {
  const sp = await searchParams;
  const view: View = sp.view === "table" || sp.view === "plan" || sp.view === "skills" ? sp.view : "cards";
  const everyone = roster();
  const filters = filtersFromParams(sp);
  const roleList = safe(() => listRoles(), []);
  const assignments = safe(() => listAssignments(), {} as Record<string, string[]>);
  const characters = filterCharacters(everyone, roleList, assignments, filters);
  const ids = characters.map((c) => c.id);
  // Switching views keeps the filters.
  const keep = new URLSearchParams();
  for (const k of ["q", "class", "race", "alliance", "role"]) {
    const v = sp[k];
    if (typeof v === "string" && v) keep.set(k, v);
  }
  const hrefFor = (v: View) => {
    const p = new URLSearchParams(keep);
    if (v !== "cards") p.set("view", v);
    const qs = p.toString();
    return qs ? `/party/characters?${qs}` : "/party/characters";
  };
  const tabs = (
    <div className="flex flex-wrap items-start gap-x-4">
      <SubTabs
        label="Roster view"
        tabs={[
          { href: hrefFor("cards"), label: "Cards", on: view === "cards" },
          { href: hrefFor("table"), label: "At a glance", on: view === "table" },
          { href: hrefFor("plan"), label: "Plan", on: view === "plan" },
          { href: hrefFor("skills"), label: "Skill lines", on: view === "skills" },
        ]}
      />
      <RosterFilters
        choices={filterChoices(everyone, roleList, assignments)}
        current={filters}
        shown={characters.length}
        total={everyone.length}
      />
    </div>
  );
  const skyshards = view === "cards" ? safe(() => skyshardTallies(), new Map<string, SkyshardTally>()) : null;
  const noMatch = (
    <p className="party-module px-6 py-10 text-center text-fg-muted">No characters match these filters.</p>
  );
  const lead =
    view === "skills"
      ? "Every skill line for every character. Click a cell or a line to set a target."
      : view === "plan"
        ? ROSTER_PLAN_LEAD
        : view === "table"
          ? "Every character's gold, today's dailies, research and skyshards in one table."
          : "Pick a character to open their skills, gear, Champion Points, crafting and skill points.";
  if (everyone.length > 0 && view !== "cards") {
    return (
      <div className={`mx-auto w-full ${view === "skills" ? "max-w-[1600px]" : "max-w-[1400px]"}`}>
        <PageHead title="Roster" lead={lead} />
        {tabs}
        {characters.length === 0 ? noMatch : view === "table" ? <RosterTable ids={new Set(ids)} /> : view === "plan" ? <RosterPlan ids={ids} /> : <SkillGrid ids={ids} />}
      </div>
    );
  }
  return (
    <div className="mx-auto w-full max-w-[1400px]">
      <PageHead title="Roster" lead={lead} />
      {everyone.length > 0 ? tabs : null}
      {everyone.length === 0 ? (
        <p className="party-module px-6 py-10 text-center text-fg-muted">
          No characters yet. Log one out in game with the Nirnside Snapshot addon on.
        </p>
      ) : characters.length === 0 ? (
        noMatch
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {characters.map((c) => {
            const color = classColor(c.class) ?? "var(--fg-muted)";
            const known = c.lastSeen != null;
            return (
              <li key={c.id}>
                <Link
                  href={`/party/c/${encodeURIComponent(c.id)}`}
                  className="party-module flex items-center gap-3 px-4 py-3 transition-colors hover:border-border-strong"
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${known ? "" : "opacity-60"}`}
                    style={{ background: `color-mix(in srgb, ${color} 18%, transparent)`, boxShadow: `inset 0 0 0 1px ${color}` }}
                  >
                    <GameIcon name={c.class} icon={classIcon(c.class)} size={30} bare />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] leading-snug [overflow-wrap:anywhere] ${known ? "text-fg" : "text-fg-muted"}`}>{c.name}</span>
                    <span className="flex flex-wrap items-center gap-x-1.5 text-[12px] text-fg-muted">
                      <span style={{ color }}>{c.class}</span>
                      <span className="text-fg-subtle">·</span>
                      <span>{c.race}</span>
                      {c.vampire?.isVampire ? <Droplet className="h-3 w-3 text-danger" aria-label="Vampire" /> : null}
                      {c.werewolf?.isWerewolf ? <Moon className="h-3 w-3 text-info" aria-label="Werewolf" /> : null}
                    </span>
                    <span className="block text-[12px] text-fg-subtle">
                      <span style={{ color: ALLIANCE_ACCENT[c.alliance] }}>{c.alliance}</span> ·{" "}
                      {known ? <>last logout <Ago at={c.lastSeen} /></> : "not logged out yet"}
                    </span>
                    {known ? <SkyshardLine tally={skyshards?.get(c.id) ?? null} /> : null}
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-display text-[20px] leading-none tabular-nums text-fg">
                      {c.level >= 50 ? formatNumber(c.championPoints) : c.level}
                    </span>
                    <span className="block text-[11px] text-fg-subtle">{c.level >= 50 ? "CP" : "level"}</span>
                    {/* The roles the player gave, as their marks: under the figure, where a card always has room. */}
                    <RoleMarks roles={rolesForCharacter(c.id, roleList, assignments)} size={16} className="mt-1.5 max-w-[4.5rem] flex-wrap justify-end" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
