import Link from "next/link";
import { Droplet, Moon } from "lucide-react";
import { LoreHead, Panel, Quiet, Banner, Views } from "@/components/lorebook/ui";
import { RosterFilters } from "@/components/party/roster-filters";
import { ProgressGrid } from "@/components/progress/progress-grid";
import { classColor } from "@/lib/classes";
import { ALLIANCE_ACCENT, formatNumber } from "@/lib/format";
import { compareLines, lightSubjects, roster } from "@/lib/party/data";
import { account, rosterRows, ROSTER_FILTERS, rosterTags } from "@/lib/party/overview";
import { SortableTable } from "@/components/sortable-table";
import { listGoals } from "@/lib/db/goals";
import { ROSTER_PLAN_LEAD, RosterPlan } from "@/components/plan/roster-plan";
import { listAssignments, listRoles } from "@/lib/db/roles";
import { filterCharacters, filterChoices, filtersFromParams, rolesForCharacter } from "@/lib/roles/filter";
import { RoleMarks } from "@/components/role-badge";
import { buildLineGrid } from "@/lib/progress/grid";
import { skillsDoneLookup } from "@/lib/party/skills-done";
import { getPreferences } from "@/lib/prefs/store";
import { Ago } from "@/components/live-time";

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Everyone on the account, as a table you can sort (click a column) and filter, or as skill lines side by side. */
/** Columns a window narrower than this drops; what they say stays in the name's title. */
const WIDE = "hidden min-[1280px]:table-cell";

export default async function LorebookRoster({ searchParams }: PageProps<"/lorebook/characters">) {
  const sp = await searchParams;
  const view = sp.view === "skills" || sp.view === "plan" ? sp.view : "table";
  const everyone = roster();
  const filters = filtersFromParams(sp);
  const roleList = safe(() => listRoles(), []);
  const assignments = safe(() => listAssignments(), {} as Record<string, string[]>);
  const characters = filterCharacters(everyone, roleList, assignments, filters);
  const ids = new Set(characters.map((ch) => ch.id));

  const keep = new URLSearchParams();
  for (const k of ["q", "class", "race", "alliance", "role"]) {
    const v = sp[k];
    if (typeof v === "string" && v) keep.set(k, v);
  }
  const href = (next: { view?: string }) => {
    const p = new URLSearchParams(keep);
    const v = next.view ?? view;
    if (v !== "table") p.set("view", v);
    const qs = p.toString();
    return qs ? `/lorebook/characters?${qs}` : "/lorebook/characters";
  };

  if (everyone.length === 0) {
    return (
      <div>
        <LoreHead title="Roster" />
        <Quiet>No characters yet. Log one out in game with the Nirnside Snapshot addon on.</Quiet>
      </div>
    );
  }

  const byId = new Map(everyone.map((ch) => [ch.id, ch]));
  const rows = rosterRows(account()).filter((r) => ids.has(r.id));

  return (
    <div>
      <LoreHead
        title="Roster"
        lead={view === "skills" ? "Every skill line for every character. Click a cell or a line to set a target." : view === "plan" ? ROSTER_PLAN_LEAD : "Click a column to sort by it (again to reverse it); pick a name to open that character."}
        aside={
          <Views
            label="Roster view"
            views={[
              { href: href({ view: "table" }), label: "Table", on: view === "table" },
              { href: href({ view: "plan" }), label: "Plan", on: view === "plan" },
              { href: href({ view: "skills" }), label: "Skill lines", on: view === "skills" },
            ]}
          />
        }
      />
      <div className="mb-4">
        <RosterFilters
          choices={filterChoices(everyone, roleList, assignments)}
          current={filters}
          shown={characters.length}
          total={everyone.length}
        />
      </div>

      {characters.length === 0 ? (
        <Quiet>No characters match these filters.</Quiet>
      ) : view === "plan" ? (
        <RosterPlan ids={characters.map((ch) => ch.id)} plannerHref="/lorebook/planner" />
      ) : view === "skills" ? (
        <div className="flex flex-col" style={{ height: "calc(100dvh - 15rem)" }}>
          <ProgressGrid
            grid={buildLineGrid({ subjects: lightSubjects(), ...compareLines(everyone), goals: safe(() => listGoals(), []), skillsDone: safe(() => skillsDoneLookup(), undefined), planTicks: safe(() => getPreferences().planTicks, false) })}
            goals={safe(() => listGoals(), [])}
            roles={roleList.map((r) => ({ id: r.id, name: r.name }))}
            showIds={[...ids]}
          />
        </div>
      ) : (
        <Panel flush>
          <div className="overflow-x-auto">
            <SortableTable
              caption="Characters"
              filters={ROSTER_FILTERS}
              columns={[
                { label: "Name" },
                { label: "Class" },
                { label: "CP / level", num: true },
                { label: "Gold", num: true },
                // The banner beside the name already shows the alliance, so this is the column a narrow window gives up.
                { label: "Race and alliance", className: WIDE, cellClassName: WIDE },
                { label: "Dailies left", num: true, title: "Sort by dailies still to do today" },
                { label: "Research", num: true, title: "Sort by research finished, then idle slots" },
                { label: "Skyshards", num: true, title: "Skyshards absorbed, of every one in the game" },
                { label: "Last logout", num: true },
              ]}
              rows={rows.map((r) => {
                const ch = byId.get(r.id);
                const page = `/lorebook/c/${encodeURIComponent(r.id)}`;
                const left = r.dailies && r.dailies.total > 0 ? r.dailies.total - r.dailies.done : null;
                return {
                  key: r.id,
                  tags: rosterTags(r),
                  text: `${r.name} ${r.className} ${r.race} ${ch?.alliance ?? ""}`,
                  sort: [
                    r.name,
                    r.className,
                    r.level >= 50 ? 50 + r.championPoints : r.level,
                    r.gold,
                    `${r.race} ${ch?.alliance ?? ""}`,
                    left,
                    r.research ? r.research.finished * 100 + r.research.idle : null,
                    r.skyshards?.absorbed ?? null,
                    r.lastSeen == null ? null : -r.lastSeen,
                  ],
                  cells: [
                    <>
                      <Link href={page} title={`${r.race} · ${ch?.alliance ?? r.alliance}`} className={`inline-flex items-center gap-2 ${r.lastSeen == null ? "text-fg-muted" : "text-fg"} hover:text-accent`}>
                        <Banner alliance={r.alliance} className={r.className} size={14} unknown={r.lastSeen == null} />
                        {r.name}
                      </Link>
                      {ch?.vampire?.isVampire ? <Droplet className="ml-1.5 inline h-3 w-3 text-danger" aria-label="Vampire" /> : null}
                      {ch?.werewolf?.isWerewolf ? <Moon className="ml-1.5 inline h-3 w-3 text-info" aria-label="Werewolf" /> : null}
                      <RoleMarks roles={rolesForCharacter(r.id, roleList, assignments)} className="ml-1.5 align-middle" />
                    </>,
                    <span key="class" style={{ color: classColor(r.className) }}>
                      {r.className}
                    </span>,
                    r.level >= 50 ? formatNumber(r.championPoints) : `Lv ${r.level}`,
                    <span key="gold" className="text-fg-muted">
                      {r.gold == null ? "—" : formatNumber(r.gold)}
                    </span>,
                    <span key="race" className="text-fg-muted">
                      {r.race}
                      {ch ? (
                        <>
                          {" · "}
                          <span style={{ color: ALLIANCE_ACCENT[ch.alliance] }}>{ch.alliance}</span>
                        </>
                      ) : null}
                    </span>,
                    !r.dailies ? (
                      <span className="text-fg-subtle">not since reset</span>
                    ) : r.dailies.total === 0 ? (
                      <span className="text-fg-subtle">—</span>
                    ) : left === 0 ? (
                      <span className="text-ok">done</span>
                    ) : (
                      <span className="text-fg">
                        {left} <span className="text-fg-subtle">of {r.dailies.total}</span>
                      </span>
                    ),
                    !r.research ? (
                      <span className="text-fg-subtle">—</span>
                    ) : r.research.finished > 0 || r.research.idle > 0 ? (
                      <Link href={`${page}/crafting`} className="hover:underline">
                        {r.research.finished > 0 ? <span className="text-ok">{r.research.finished} done</span> : null}
                        {r.research.finished > 0 && r.research.idle > 0 ? <span className="text-fg-subtle"> · </span> : null}
                        {r.research.idle > 0 ? <span className="text-info">{r.research.idle} idle</span> : null}
                      </Link>
                    ) : (
                      <span className="text-fg-subtle">all busy</span>
                    ),
                    r.skyshards ? (
                      <Link href={`${page}/points`} className="whitespace-nowrap text-fg hover:text-accent">
                        {r.skyshards.absorbed} <span className="text-fg-subtle">of {r.skyshards.total}</span>
                      </Link>
                    ) : (
                      <span className="text-fg-subtle" title="No logout with Snapshot 0.9.57 or later on this character">—</span>
                    ),
                    <span key="seen" className="text-fg-subtle">
                      {r.lastSeen == null ? "not yet" : <Ago at={r.lastSeen} />}
                    </span>,
                  ],
                };
              })}
            />
          </div>
        </Panel>
      )}
    </div>
  );
}
