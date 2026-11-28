import Link from "next/link";
import { notFound } from "next/navigation";
import { Meter, Pane, Quiet, inWords } from "@/components/orrery/ui";
import { EquippedPanel } from "@/components/party/equipped-panel";
import { TodayPanel } from "@/components/party/today-panel";
import { CharacterStatus } from "@/components/party/character-status";
import { CharacterSheet as SheetPanel } from "@/components/party/character-sheet";
import { HoverTip } from "@/components/party/hover-tip";
import { EsoText } from "@/components/eso-text";
import { ResetCountdown } from "@/components/reset-countdown";
import { RolePicker } from "@/components/role-picker";
import { idleSlots } from "@/lib/game/research";
import { readCharacter } from "@/lib/game/understand";
import { abilityLines, classLines, gameRules, mundusTexts, resetClock } from "@/lib/db/game-knowledge";
import { getAccount, getCharacter, getDataSource } from "@/lib/db/queries";
import { listGoals } from "@/lib/db/goals";
import { listAssignments, listRoles } from "@/lib/db/roles";
import { getDailyTracking } from "@/lib/db/daily-tracking";
import { rolesForCharacter } from "@/lib/roles/filter";
import { formatNumber, timeAgo } from "@/lib/format";
import { currentUnix, dailyResetHourUtc, nextEsoResetAt } from "@/lib/game/daily-reset";
import { communityPledgesForUnix } from "@/lib/game/pledges";
import { presentCharacterDailies } from "@/lib/dailies/present";
import { toGoalSubject } from "@/lib/goals/progress";
import { governs } from "@/lib/goals/effective";
import { buildGoalIndexes, characterGoalRows } from "@/lib/planner/data";
import { presentSheet } from "@/lib/party/sheet";
import { presentEquipped, todayRows } from "@/lib/party/character";
import { DAILY_TRACKABLES, trackedFor } from "@/lib/party/daily-tracking";
import { toOrreryHref } from "@/lib/orrery/links";
import { readSky } from "@/lib/orrery/events";
import { presentResearch } from "@/lib/knowledge/present";
import { TIER_COLOR, TIER_LABEL, type GoalTier } from "@/lib/goals/types";
import { constellationColor, tradeskillColor } from "@/lib/ui/game-colors";

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** One character: what's in motion for them, what they wear, what's left to level, today, and the sheet. */
export default async function OrreryCharacter({ params }: PageProps<"/orrery/c/[id]">) {
  const { id } = await params;
  const c = safe(() => getCharacter(decodeURIComponent(id)), null);
  if (!c) notFound();
  const base = `/orrery/c/${encodeURIComponent(c.id)}`;

  if (c.lastSeen == null) {
    return (
      <Pane>
        <p className="py-8 text-center text-fg-muted">
          {c.name} takes their place once they log out (or <code className="rounded bg-surface-2 px-1">/reloadui</code>) with the Nirnside
          Snapshot addon on.
        </p>
      </Pane>
    );
  }

  const now = currentUnix();
  const account = safe(() => getAccount(), null);
  const region = resetClock(account?.region === "NA" ? "NA" : "EU");
  const isSample = safe(() => getDataSource(), null)?.kind === "sample";
  const sheet = presentSheet(c, now);
  const roles = safe(() => listRoles(), []);
  const assigned = safe(() => rolesForCharacter(c.id, roles, listAssignments()), []);
  const rules = gameRules();
  const reading = readCharacter(
    c,
    safe(classLines, new Map()),
    safe(abilityLines, new Map()),
    { rules, mundus: safe(mundusTexts, []), companions: account?.companions ?? [] },
    now,
  );
  const equipped = presentEquipped(c, reading, toOrreryHref);
  const dailies = presentCharacterDailies(c, now, { treatAsFresh: isSample, todayPledges: communityPledgesForUnix(now, region), region });
  const tracking = trackedFor(safe(() => getDailyTracking(), { account: null, characters: {} }), c.id);
  const sky = readSky([c], now, region, (cid, rest) => `/orrery/c/${encodeURIComponent(cid)}${rest}`);
  const motion = [...sky.ready, ...sky.upcoming.filter((e) => e.kind !== "reset")];

  const goals = safe(() => listGoals(), []);
  const subject = toGoalSubject(c, assigned.map((r) => r.id), true);
  const tierOf = new Map<string, GoalTier>();
  if (goals.length > 0) {
    for (const r of safe(() => characterGoalRows(goals, subject, buildGoalIndexes()), [])) {
      if (r.goal.domain === "skillline" && governs(r.goal, goals, subject)) tierOf.set(r.goal.target.toLowerCase(), r.goal.tier);
    }
  }
  const capped = sheet.lines.filter((l) => l.cap != null);
  const maxed = capped.filter((l) => l.rank >= (l.cap ?? 0)).length;
  const tierRank: Record<GoalTier, number> = { essential: 0, optional: 1, completionist: 2 };
  const leveling = capped
    .filter((l) => l.rank < (l.cap ?? 0))
    .sort((x, y) => {
      const tx = tierOf.get(x.name.toLowerCase());
      const ty = tierOf.get(y.name.toLowerCase());
      return (tx ? tierRank[tx] : 3) - (ty ? tierRank[ty] : 3) || x.rank / (x.cap ?? 1) - y.rank / (y.cap ?? 1);
    });
  const research = presentResearch(c.research);
  const idle = research.crafts.reduce((n, cr) => n + idleSlots(cr), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13.5px] text-fg-muted">
        {reading.mundus.blessings.length > 0 ? (
          <span>
            Mundus:{" "}
            {reading.mundus.blessings.map((m, i) => (
              <span key={m.name}>
                {i > 0 ? ", " : null}
                {m.text || m.amount ? (
                  <HoverTip
                    tip={
                      <>
                        {m.amount ? <span className="block text-[13px] font-medium tabular-nums text-fg">{m.amount}</span> : null}
                        {m.text ? (
                          <span className="mt-0.5 block text-[13px] text-fg-muted">
                            <EsoText text={m.text} />
                          </span>
                        ) : null}
                      </>
                    }
                  >
                    <span className="cursor-help text-fg underline decoration-dotted underline-offset-2">{m.name}</span>
                  </HoverTip>
                ) : (
                  <span className="text-fg">{m.name}</span>
                )}
              </span>
            ))}
          </span>
        ) : null}
        <RolePicker characterId={c.id} assigned={assigned} roles={roles} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Pane
          title="In motion"
          meta={idle > 0 ? `${idle} research ${idle === 1 ? "slot" : "slots"} idle` : "every research slot busy"}
          action={{ href: `${base}/crafting`, label: "Research" }}
          className="xl:col-span-4"
        >
          {motion.length === 0 ? (
            <Quiet>Nothing running: no research, no lesson due, no buff with an end.</Quiet>
          ) : (
            <ul className="mb-4 space-y-1">
              {motion.map((e, i) => {
                const ready = e.at <= now;
                const tone = ready ? "var(--aurora)" : e.kind === "research" ? (tradeskillColor(e.craft ?? "") ?? "var(--accent)") : e.kind === "riding" ? "var(--info)" : "var(--fg-muted)";
                return (
                  <li key={i}>
                    <Link href={e.href || base} className="-mx-2 flex items-start gap-3 rounded-xl px-2 py-1.5 hover:bg-surface-2/60">
                      <span className="mt-[7px] h-2 w-2 shrink-0 rounded-full" style={{ background: tone, boxShadow: `0 0 8px ${tone}` }} aria-hidden />
                      <span className="min-w-0 flex-1 truncate text-[14px] text-fg">{e.label}</span>
                      <span className={`shrink-0 text-[13px] tabular-nums ${ready ? "text-ok" : "text-fg-subtle"}`}>
                        {ready ? (e.at < now - 60 ? `ready, ${timeAgo(e.at)}` : "ready") : `in ${inWords(e.at - now)}`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {research.crafts.length > 0 ? (
            <div className="border-t border-[var(--glass-edge)] pt-3">
              <p className="mb-1.5 text-[12px] text-fg-subtle">Research slots</p>
              <ul className="space-y-1 text-[13px]">
                {research.crafts.map((cr) => {
                  const free = idleSlots(cr);
                  const tone = tradeskillColor(cr.craft) ?? "var(--fg-muted)";
                  return (
                    <li key={cr.name} className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate" style={{ color: tone }}>
                        {cr.name}
                        <span className="ml-2 text-fg-subtle">
                          {cr.known}/{cr.total}
                        </span>
                      </span>
                      <span className={`shrink-0 tabular-nums ${free > 0 ? "text-info" : "text-fg-subtle"}`}>
                        {free > 0 ? `${free} of ${cr.maxSlots} idle` : `${cr.maxSlots} busy`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </Pane>

        <Pane title="Equipped" meta="hover a piece for its set" action={{ href: `${base}/gear`, label: "Gear and setups" }} className="xl:col-span-8">
          {equipped.any ? (
            <EquippedPanel armor={equipped.armor} jewelry={equipped.jewelry} front={equipped.front} back={equipped.back} sets={equipped.sets} />
          ) : (
            <Quiet>No gear captured on the last save.</Quiet>
          )}
        </Pane>

        <Pane
          title="Skill lines"
          meta={capped.length > 0 ? `${maxed} of ${capped.length} at their cap` : undefined}
          action={{ href: `${base}/skills`, label: "All skills" }}
          className="xl:col-span-5"
        >
          {leveling.length === 0 ? (
            <Quiet>{capped.length > 0 ? "Every skill line is at its cap." : "No skill lines captured yet."}</Quiet>
          ) : (
            <ul className="max-h-[24rem] space-y-2.5 overflow-y-auto pr-1">
              {leveling.map((l) => {
                const tier = tierOf.get(l.name.toLowerCase());
                return (
                  <li key={l.name}>
                    <Link href={`${base}/skills?line=${encodeURIComponent(l.name)}`} className="group block">
                      <span className="mb-1 flex items-baseline justify-between gap-3 text-[13.5px]">
                        <span className="min-w-0 truncate text-fg group-hover:text-accent">
                          {l.name}
                          {tier ? (
                            <span className="ml-2 text-[11.5px]" style={{ color: TIER_COLOR[tier] }}>
                              {TIER_LABEL[tier]}
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 tabular-nums text-fg-muted">
                          {l.rank}
                          <span className="text-fg-subtle"> / {l.cap}</span>
                        </span>
                      </span>
                      <Meter value={l.rank} max={l.cap ?? 1} color={tier ? TIER_COLOR[tier] : undefined} label={`${l.name} rank`} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Pane>

        <Pane
          title="Today"
          meta={<ResetCountdown compact resetAt={nextEsoResetAt(now, region)} resetHourUtc={dailyResetHourUtc(region)} />}
          action={{ href: "/orrery/dailies", label: "Everyone" }}
          className="xl:col-span-4"
        >
          <TodayPanel characterId={c.id} characterName={c.name} rows={todayRows(dailies)} scanned={dailies.scanned} trackables={DAILY_TRACKABLES} tracked={tracking.keys} own={tracking.own} />
        </Pane>

        <Pane title="Champion Points" action={{ href: `${base}/champion`, label: "Constellations" }} className="xl:col-span-3">
          {sheet.champion.length === 0 ? (
            <Quiet>No Champion Points captured.</Quiet>
          ) : (
            <div className="space-y-4">
              {sheet.champion.map((d) => {
                const tone = constellationColor(d.discipline) ?? "var(--fg-muted)";
                return (
                  <section key={d.discipline}>
                    <h3 className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
                      <span style={{ color: tone }}>{d.discipline}</span>
                      <span className="tabular-nums text-fg-subtle">{formatNumber(d.spent)}</span>
                    </h3>
                    {d.slotted.length === 0 ? (
                      <Quiet>Nothing slotted</Quiet>
                    ) : (
                      <ul className="space-y-0.5 text-[13px] text-fg">
                        {d.slotted.map((s) => (
                          <li key={s} className="border-l pl-2" style={{ borderColor: tone }}>
                            {s}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </Pane>

        <Pane title="On the character" meta="as of the last save" className="xl:col-span-12">
          <CharacterStatus reading={reading} skyshardsPerPoint={rules.skyshardsPerPoint} />
        </Pane>

        <Pane title="Character sheet" meta={reading.stats ? "as the game's Stats window showed it" : undefined} className="xl:col-span-12">
          <SheetPanel stats={reading.stats} bars={reading.skillBars} />
        </Pane>

        {sheet.setups.length > 0 ? (
          <Pane title="Wizard's Wardrobe setups" meta="plans, not what's worn" action={{ href: `${base}/gear#setups`, label: "Gear and setups" }} className="xl:col-span-12">
            <ul className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-2 xl:grid-cols-3">
              {sheet.setups.map((st) => (
                <li key={`${st.zone}-${st.page}`} className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-fg">
                    {st.page}
                    <span className="text-fg-muted"> · {st.setups.filter((n) => n && n.toLowerCase() !== "empty").join(", ") || "empty"}</span>
                  </span>
                  <span className="shrink-0 text-[12px] text-fg-subtle">{st.zone}</span>
                </li>
              ))}
            </ul>
          </Pane>
        ) : null}
      </div>
    </div>
  );
}
