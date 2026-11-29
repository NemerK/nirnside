import Link from "next/link";
import { Droplet, Moon } from "lucide-react";
import { LoreHead, Leaf, Quiet, Shield, Views } from "@/components/lorebook/ui";
import { RosterFilters } from "@/components/party/roster-filters";
import { ProgressGrid } from "@/components/progress/progress-grid";
import { classColor } from "@/lib/classes";
import { ALLIANCE_ACCENT, formatNumber, timeAgo } from "@/lib/format";
import { compareLines, lightSubjects, roster } from "@/lib/party/data";
import { ROSTER_SORTS as SORTS, account, rosterRows, rosterSortFrom, sortRosterRows as sortRows } from "@/lib/party/overview";
import { listGoals } from "@/lib/db/goals";
import { listAssignments, listRoles } from "@/lib/db/roles";
import { filterCharacters, filterChoices, filtersFromParams } from "@/lib/roles/filter";
import { buildLineGrid } from "@/lib/progress/grid";

const ink = (color?: string) => (color ? `color-mix(in oklab, ${color} 62%, var(--fg))` : undefined);

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Everyone on the account, as a table you can sort and filter, or as skill lines side by side. */
export default async function LorebookRoster({ searchParams }: PageProps<"/lorebook/characters">) {
  const sp = await searchParams;
  const view = sp.view === "skills" ? "skills" : "table";
  const sort = rosterSortFrom(sp.sort);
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
  const href = (next: { view?: string; sort?: string }) => {
    const p = new URLSearchParams(keep);
    const v = next.view ?? view;
    if (v !== "table") p.set("view", v);
    const s = next.sort ?? (sort === "roster" ? undefined : sort);
    if (s && v === "table") p.set("sort", s);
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
  const rows = sortRows(
    rosterRows(account()).filter((r) => ids.has(r.id)),
    sort,
  );

  return (
    <div>
      <LoreHead
        title="Roster"
        lead={view === "skills" ? "Every skill line for every character. Click a cell or a line to set a target." : "Sort by any column; pick a name to open that character."}
        aside={
          <Views
            label="Roster view"
            views={[
              { href: href({ view: "table" }), label: "Table", on: view === "table" },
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
      ) : view === "skills" ? (
        <div className="flex flex-col" style={{ height: "calc(100dvh - 15rem)" }}>
          <ProgressGrid
            grid={buildLineGrid({ subjects: lightSubjects(), ...compareLines(everyone), goals: safe(() => listGoals(), []) })}
            goals={safe(() => listGoals(), [])}
            roles={roleList.map((r) => ({ id: r.id, name: r.name }))}
            showIds={[...ids]}
          />
        </div>
      ) : (
        <Leaf flush>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  {SORTS.map((s) => (
                    <th key={s.id} className={s.num ? "num" : undefined} aria-sort={sort === s.id ? (s.num ? "descending" : "ascending") : undefined}>
                      <Link href={href({ sort: s.id })} className={sort === s.id ? "text-fg" : "hover:text-fg"}>
                        {s.label}
                        {sort === s.id ? " ↓" : ""}
                      </Link>
                    </th>
                  ))}
                  <th>Race · alliance</th>
                  <th className="num">Dailies today</th>
                  <th className="num">Research</th>
                  <th className="num" aria-sort={sort === "seen" ? "descending" : undefined}>
                    <Link href={href({ sort: "seen" })} className={sort === "seen" ? "text-fg" : "hover:text-fg"}>
                      Last logout{sort === "seen" ? " ↓" : ""}
                    </Link>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const ch = byId.get(r.id);
                  const page = `/lorebook/c/${encodeURIComponent(r.id)}`;
                  return (
                    <tr key={r.id}>
                      <td>
                        <Link href={page} className={`inline-flex items-center gap-2 ${r.lastSeen == null ? "text-fg-muted" : "text-fg"} hover:text-accent`}>
                          <Shield alliance={r.alliance} className={r.className} size={16} unknown={r.lastSeen == null} />
                          {r.name}
                        </Link>
                        {ch?.vampire?.isVampire ? <Droplet className="ml-1.5 inline h-3 w-3 text-danger" aria-label="Vampire" /> : null}
                        {ch?.werewolf?.isWerewolf ? <Moon className="ml-1.5 inline h-3 w-3 text-info" aria-label="Werewolf" /> : null}
                      </td>
                      <td style={{ color: ink(classColor(r.className)) }}>{r.className}</td>
                      <td className="num">{r.level >= 50 ? formatNumber(r.championPoints) : `Lv ${r.level}`}</td>
                      <td className="num text-fg-muted">{r.gold == null ? "—" : formatNumber(r.gold)}</td>
                      <td className="text-fg-muted">
                        {r.race}
                        {ch ? (
                          <>
                            {" · "}
                            <span style={{ color: ink(ALLIANCE_ACCENT[ch.alliance]) }}>{ch.alliance}</span>
                          </>
                        ) : null}
                      </td>
                      <td className="num">
                        {!r.dailies ? (
                          <span className="text-fg-subtle">not since reset</span>
                        ) : r.dailies.total === 0 ? (
                          <span className="text-fg-subtle">—</span>
                        ) : (
                          <span className={r.dailies.done >= r.dailies.total ? "text-ok" : "text-fg"}>
                            {r.dailies.done} / {r.dailies.total}
                          </span>
                        )}
                      </td>
                      <td className="num">
                        {!r.research ? (
                          <span className="text-fg-subtle">—</span>
                        ) : r.research.finished > 0 || r.research.idle > 0 ? (
                          <Link href={`${page}/crafting`} className="hover:underline">
                            {r.research.finished > 0 ? <span className="text-ok">{r.research.finished} done</span> : null}
                            {r.research.finished > 0 && r.research.idle > 0 ? <span className="text-fg-subtle"> · </span> : null}
                            {r.research.idle > 0 ? <span className="text-info">{r.research.idle} idle</span> : null}
                          </Link>
                        ) : (
                          <span className="text-fg-subtle">all busy</span>
                        )}
                      </td>
                      <td className="num text-fg-subtle">{r.lastSeen == null ? "not yet" : timeAgo(r.lastSeen)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Leaf>
      )}
    </div>
  );
}
