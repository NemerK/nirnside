import Link from "next/link";
import { Droplet, Moon } from "lucide-react";
import { OrreryHead, Quiet, Ring, Views } from "@/components/orrery/ui";
import { RosterFilters } from "@/components/party/roster-filters";
import { ProgressGrid } from "@/components/progress/progress-grid";
import { GameIcon } from "@/components/game-icon";
import { classColor, classIcon } from "@/lib/classes";
import { ALLIANCE_ACCENT, formatNumber } from "@/lib/format";
import { compareLines, lightSubjects, roster } from "@/lib/party/data";
import { account, rosterRows } from "@/lib/party/overview";
import { getChampionAllocations } from "@/lib/db/queries";
import { listGoals } from "@/lib/db/goals";
import { ROSTER_PLAN_LEAD, RosterPlan } from "@/components/plan/roster-plan";
import { listAssignments, listRoles } from "@/lib/db/roles";
import { filterCharacters, filterChoices, filtersFromParams, rolesForCharacter } from "@/lib/roles/filter";
import { RoleMarks } from "@/components/role-badge";
import { buildLineGrid } from "@/lib/progress/grid";
import { skillsDoneLookup } from "@/lib/party/skills-done";
import { getPreferences } from "@/lib/prefs/store";
import { constellationColor } from "@/lib/ui/game-colors";
import { Ago } from "@/components/live-time";

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Everyone on the account as cards, each with their Champion ring; or every skill line side by side. */
export default async function OrreryRoster({ searchParams }: PageProps<"/orrery/characters">) {
  const sp = await searchParams;
  const view = sp.view === "skills" || sp.view === "plan" ? sp.view : "cards";
  const everyone = roster();
  const filters = filtersFromParams(sp);
  const roleList = safe(() => listRoles(), []);
  const assignments = safe(() => listAssignments(), {} as Record<string, string[]>);
  const characters = filterCharacters(everyone, roleList, assignments, filters);
  const ids = new Set(characters.map((c) => c.id));
  const keep = new URLSearchParams();
  for (const k of ["q", "class", "race", "alliance", "role"]) {
    const v = sp[k];
    if (typeof v === "string" && v) keep.set(k, v);
  }
  const href = (v: string) => {
    const p = new URLSearchParams(keep);
    if (v !== "cards") p.set("view", v);
    const qs = p.toString();
    return qs ? `/orrery/characters?${qs}` : "/orrery/characters";
  };

  if (everyone.length === 0) {
    return (
      <div>
        <OrreryHead title="Roster" />
        <Quiet>No characters yet. Log one out in game with the Nirnside Snapshot addon on.</Quiet>
      </div>
    );
  }

  const rows = new Map(rosterRows(account()).map((r) => [r.id, r]));
  // The light roster carries no stars; the rings read the allocations on their own.
  const champion = new Map(safe(() => getChampionAllocations(), []).map((c) => [c.id, c.champion]));

  return (
    <div>
      <OrreryHead
        title="Roster"
        lead={view === "skills" ? "Every skill line for every character. Click a cell or a line to set a target." : view === "plan" ? ROSTER_PLAN_LEAD : "Pick a character to open their sky."}
        aside={
          <Views
            label="Roster view"
            views={[
              { href: href("cards"), label: "Cards", on: view === "cards" },
              { href: href("plan"), label: "Plan", on: view === "plan" },
              { href: href("skills"), label: "Skill lines", on: view === "skills" },
            ]}
          />
        }
      />
      <div className="mb-5">
        <RosterFilters choices={filterChoices(everyone, roleList, assignments)} current={filters} shown={characters.length} total={everyone.length} />
      </div>
      {characters.length === 0 ? (
        <Quiet>No characters match these filters.</Quiet>
      ) : view === "plan" ? (
        <RosterPlan ids={characters.map((c) => c.id)} plannerHref="/orrery/planner" />
      ) : view === "skills" ? (
        <div className="flex flex-col" style={{ height: "calc(100dvh - 17rem)" }}>
          <ProgressGrid
            grid={buildLineGrid({ subjects: lightSubjects(), ...compareLines(everyone), goals: safe(() => listGoals(), []), skillsDone: safe(() => skillsDoneLookup(), undefined), planTicks: safe(() => getPreferences().planTicks, false) })}
            goals={safe(() => listGoals(), [])}
            roles={roleList.map((r) => ({ id: r.id, name: r.name }))}
            showIds={[...ids]}
          />
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {characters.map((c) => {
            const r = rows.get(c.id);
            const color = classColor(c.class) ?? "var(--fg-muted)";
            const known = c.lastSeen != null;
            const disciplines = (champion.get(c.id) ?? []).map((d) => ({
              value: d.stars.reduce((n, s) => n + (s.points ?? 0), 0),
              color: constellationColor(d.name) ?? "var(--meter)",
              title: d.name,
            }));
            const left = r?.dailies ? Math.max(0, r.dailies.total - r.dailies.done) : null;
            return (
              <li key={c.id}>
                <Link href={`/orrery/c/${encodeURIComponent(c.id)}`} className="orrery-glass block overflow-hidden p-5">
                  <span
                    className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full opacity-30 blur-xl"
                    style={{ background: `radial-gradient(circle, ${color}, transparent 70%)` }}
                    aria-hidden
                  />
                  <div className="relative flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <span className={`font-display block truncate text-[26px] leading-tight ${known ? "text-fg" : "text-fg-muted"}`}>{c.name}</span>
                      <span className="mt-1 flex items-center gap-1.5 text-[13px] text-fg-muted">
                        <GameIcon name={c.class} icon={classIcon(c.class)} size={16} bare />
                        <span style={{ color }}>{c.class}</span>
                        <span className="text-fg-subtle">·</span>
                        <span>{c.race}</span>
                        {c.vampire?.isVampire ? <Droplet className="h-3 w-3 text-danger" aria-label="Vampire" /> : null}
                        {c.werewolf?.isWerewolf ? <Moon className="h-3 w-3 text-info" aria-label="Werewolf" /> : null}
                        <RoleMarks roles={rolesForCharacter(c.id, roleList, assignments)} size={15} className="ml-0.5" />
                      </span>
                      <span className="block text-[12.5px]" style={{ color: ALLIANCE_ACCENT[c.alliance] }}>
                        {c.alliance}
                      </span>
                    </div>
                    {c.level >= 50 && disciplines.length > 0 ? (
                      <Ring parts={disciplines} size={64} stroke={5} label="Champion Points by discipline">
                        <span className="orrery-figure text-[14px] text-fg">{formatNumber(c.championPoints)}</span>
                      </Ring>
                    ) : (
                      <span className="orrery-figure text-[26px] text-fg">{c.level >= 50 ? formatNumber(c.championPoints) : `Lv ${c.level}`}</span>
                    )}
                  </div>
                  <dl className="relative mt-4 grid grid-cols-4 gap-2 border-t border-[var(--glass-edge)] pt-3 text-[12px]">
                    <div>
                      <dt className="text-fg-subtle">Dailies</dt>
                      <dd className={left === 0 ? "text-ok" : "text-fg"}>{!r?.dailies ? "—" : r.dailies.total === 0 ? "—" : left === 0 ? "done" : `${left} left`}</dd>
                    </div>
                    <div>
                      <dt className="text-fg-subtle">Research</dt>
                      <dd className="text-fg">
                        {!r?.research ? "—" : r.research.finished > 0 ? <span className="text-ok">{r.research.finished} done</span> : r.research.idle > 0 ? <span className="text-info">{r.research.idle} idle</span> : "busy"}
                      </dd>
                    </div>
                    <div title={r?.skyshards ? `${r.skyshards.absorbed} of ${r.skyshards.total} skyshards absorbed` : "No logout with Snapshot 0.9.57 or later on this character"}>
                      <dt className="text-fg-subtle">Skyshards</dt>
                      <dd className="tabular-nums text-fg">
                        {r?.skyshards ? (
                          <>
                            {r.skyshards.absorbed}
                            <span className="text-fg-subtle">/{r.skyshards.total}</span>
                          </>
                        ) : (
                          "—"
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-fg-subtle">Saved</dt>
                      <dd className="text-fg">{known ? <Ago at={c.lastSeen} /> : "not yet"}</dd>
                    </div>
                  </dl>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
