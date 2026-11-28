import Link from "next/link";
import { notFound } from "next/navigation";
import { Meter, Panel, Quiet, Row } from "@/components/ledger/ui";
import { EquippedPanel } from "@/components/party/equipped-panel";
import { TodayPanel } from "@/components/party/today-panel";
import { CharacterStatus } from "@/components/party/character-status";
import { CharacterSheet as SheetPanel } from "@/components/party/character-sheet";
import { ResetCountdown } from "@/components/reset-countdown";
import { RolePicker } from "@/components/role-picker";
import { HoverTip } from "@/components/party/hover-tip";
import { EsoText } from "@/components/eso-text";
import { countDown } from "@/lib/game/addons";
import { idleSlots } from "@/lib/game/research";
import { readCharacter } from "@/lib/game/understand";
import { abilityLines, classLines, gameRules, mundusTexts, resetClock } from "@/lib/db/game-knowledge";
import { getAccount, getCharacter, getDataSource } from "@/lib/db/queries";
import { listGoals } from "@/lib/db/goals";
import { listAssignments, listRoles } from "@/lib/db/roles";
import { getDailyTracking } from "@/lib/db/daily-tracking";
import { rolesForCharacter } from "@/lib/roles/filter";
import { formatNumber } from "@/lib/format";
import { currentUnix, dailyResetHourUtc, nextEsoResetAt } from "@/lib/game/daily-reset";
import { communityPledgesForUnix } from "@/lib/game/pledges";
import { presentCharacterDailies } from "@/lib/dailies/present";
import { toGoalSubject } from "@/lib/goals/progress";
import { governs } from "@/lib/goals/effective";
import { buildGoalIndexes, characterGoalRows } from "@/lib/planner/data";
import { presentSheet } from "@/lib/party/sheet";
import { presentEquipped, todayRows } from "@/lib/party/character";
import { DAILY_TRACKABLES, trackedFor } from "@/lib/party/daily-tracking";
import { toLedgerHref } from "@/lib/ledger/links";
import { presentResearch } from "@/lib/knowledge/present";
import { TIER_COLOR, TIER_LABEL, type GoalTier } from "@/lib/goals/types";
import { constellationColor } from "@/lib/ui/game-colors";
import { formatTimeLeft } from "@/lib/today/present";

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** One character's summary: what they wear, what's left to level, today, research, Champion Points, the sheet. */
export default async function LedgerCharacter({ params }: PageProps<"/ledger/c/[id]">) {
  const { id } = await params;
  const c = safe(() => getCharacter(decodeURIComponent(id)), null);
  if (!c) notFound();
  const base = `/ledger/c/${encodeURIComponent(c.id)}`;

  if (c.lastSeen == null) {
    return (
      <Panel>
        <p className="py-6 text-center text-fg-muted">
          Nirnside knows {c.name} once they log out (or <code className="rounded bg-surface-2 px-1">/reloadui</code>) with the
          Nirnside Snapshot addon on. Their skills, gear, research and dailies fill in then.
        </p>
      </Panel>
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
  const equipped = presentEquipped(c, reading, toLedgerHref);
  const dailies = presentCharacterDailies(c, now, { treatAsFresh: isSample, todayPledges: communityPledgesForUnix(now, region), region });
  const tracking = trackedFor(safe(() => getDailyTracking(), { account: null, characters: {} }), c.id);

  // The target governing each skill line for this character, if any.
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
  const elapsed = Math.max(0, now - c.lastSeen);
  const running = research.inProgress.map((r) => ({ ...r, left: countDown(r.remainingSeconds, elapsed) }));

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
        <div className="space-y-5 xl:col-span-7">
          <Panel title="Equipped" meta="hover a piece for its set" action={{ href: `${base}/gear`, label: "Gear and setups" }}>
            {equipped.any ? (
              <EquippedPanel armor={equipped.armor} jewelry={equipped.jewelry} front={equipped.front} back={equipped.back} sets={equipped.sets} />
            ) : (
              <Quiet>No gear captured on the last save.</Quiet>
            )}
          </Panel>

          <Panel
            title="Skill lines"
            meta={capped.length > 0 ? `${maxed} of ${capped.length} at their cap` : undefined}
            action={{ href: `${base}/skills`, label: "All skills" }}
            flush
          >
            {leveling.length === 0 ? (
              <div className="px-4 py-3.5">
                <Quiet>{capped.length > 0 ? "Every skill line is at its cap." : "No skill lines captured yet."}</Quiet>
              </div>
            ) : (
              <div className="max-h-[26rem] overflow-y-auto">
                <table className="ledger-table">
                  <thead className="sticky top-0 bg-surface">
                    <tr>
                      <th>Line</th>
                      <th>Target</th>
                      <th className="num">Rank</th>
                      <th className="w-[32%]">
                        <span className="sr-only">Progress</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {leveling.map((l) => {
                      const tier = tierOf.get(l.name.toLowerCase());
                      return (
                        <tr key={l.name}>
                          <td>
                            <Link href={`${base}/skills?line=${encodeURIComponent(l.name)}`} className="text-fg hover:text-accent">
                              {l.name}
                            </Link>
                            <span className="block text-[12px] text-fg-subtle">{l.category}</span>
                          </td>
                          <td className="text-[13px]" style={{ color: tier ? TIER_COLOR[tier] : undefined }}>
                            {tier ? TIER_LABEL[tier] : <span className="text-fg-subtle">—</span>}
                          </td>
                          <td className="num">
                            {l.rank}
                            <span className="text-fg-subtle"> / {l.cap}</span>
                          </td>
                          <td>
                            <Meter value={l.rank} max={l.cap ?? 1} color={tier ? TIER_COLOR[tier] : undefined} label={`${l.name} rank`} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-5 xl:col-span-5">
          <Panel
            title="Today"
            meta={<ResetCountdown compact resetAt={nextEsoResetAt(now, region)} resetHourUtc={dailyResetHourUtc(region)} />}
            action={{ href: "/ledger/dailies", label: "Everyone" }}
          >
            <TodayPanel
              characterId={c.id}
              characterName={c.name}
              rows={todayRows(dailies)}
              scanned={dailies.scanned}
              trackables={DAILY_TRACKABLES}
              tracked={tracking.keys}
              own={tracking.own}
            />
          </Panel>

          <Panel title="Research" meta="keeps running after logout" action={{ href: `${base}/crafting`, label: "Crafting" }} flush>
            {research.crafts.length === 0 ? (
              <div className="px-4 py-3.5">
                <Quiet>No research captured yet.</Quiet>
              </div>
            ) : (
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Craft</th>
                    <th className="num">Traits</th>
                    <th>Slots</th>
                  </tr>
                </thead>
                <tbody>
                  {research.crafts.map((cr) => {
                    const mine = running.filter((r) => r.craftName === cr.name);
                    const idle = idleSlots({ ...cr, researching: mine.length });
                    return (
                      <tr key={cr.name}>
                        <td className="text-fg">{cr.name}</td>
                        <td className="num text-fg-muted">
                          {cr.known}
                          <span className="text-fg-subtle"> / {cr.total}</span>
                        </td>
                        <td className="text-[13px]">
                          {mine.map((r) => (
                            <span key={`${r.line}-${r.trait}`} className="block" title={`${r.line}: ${r.trait}`}>
                              <span className={r.left === 0 ? "text-ok" : "text-fg-muted"}>
                                {r.line} · {r.trait}
                              </span>{" "}
                              <span className="tabular-nums text-fg-subtle">{r.left === 0 ? "done" : r.left == null ? "" : formatTimeLeft(r.left)}</span>
                            </span>
                          ))}
                          {idle > 0 ? <span className="block text-info">{idle} idle</span> : null}
                          {mine.length === 0 && idle === 0 ? <span className="text-fg-subtle">—</span> : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Panel>

          <Panel title="Craft knowledge" action={{ href: `${base}/crafting`, label: "Motifs, recipes, plans" }}>
            <dl>
              <Row label="Motif chapters" value={`${formatNumber(sheet.motifs.known)} / ${formatNumber(sheet.motifs.total)}`} />
              <Row label="Recipes" value={`${formatNumber(sheet.recipes.known)} / ${formatNumber(sheet.recipes.total)}`} />
              <Row label="Furnishing plans" value={`${formatNumber(sheet.plans.known)} / ${formatNumber(sheet.plans.total)}`} />
            </dl>
          </Panel>
        </div>

        <Panel title="Champion Points" action={{ href: `${base}/champion`, label: "Constellations" }} className="xl:col-span-12">
          {sheet.champion.length === 0 ? (
            <Quiet>No Champion Points captured.</Quiet>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {sheet.champion.map((d) => {
                const tone = constellationColor(d.discipline) ?? "var(--fg-muted)";
                return (
                  <section key={d.discipline}>
                    <h3 className="mb-1.5 flex items-baseline justify-between gap-2 text-[14px]">
                      <span className="font-semibold" style={{ color: tone }}>
                        {d.discipline}
                      </span>
                      <span className="text-[12.5px] tabular-nums text-fg-subtle">{formatNumber(d.spent)} spent</span>
                    </h3>
                    {d.slotted.length === 0 ? (
                      <Quiet>Nothing slotted</Quiet>
                    ) : (
                      <ul className="space-y-0.5 text-[13.5px] text-fg">
                        {d.slotted.map((s) => (
                          <li key={s} className="border-l-2 pl-2.5" style={{ borderColor: tone }}>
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
        </Panel>

        <Panel title="On the character" meta="as of the last save" className="xl:col-span-12">
          <CharacterStatus reading={reading} skyshardsPerPoint={rules.skyshardsPerPoint} />
        </Panel>

        <Panel title="Character sheet" meta={reading.stats ? "as the game's Stats window showed it" : undefined} className="xl:col-span-12">
          <SheetPanel stats={reading.stats} bars={reading.skillBars} />
        </Panel>

        {sheet.setups.length > 0 ? (
          <Panel title="Wizard's Wardrobe setups" meta="plans, not what's worn" action={{ href: `${base}/gear#setups`, label: "Gear and setups" }} className="xl:col-span-12" flush>
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Zone</th>
                  <th>Page</th>
                  <th>Setups</th>
                </tr>
              </thead>
              <tbody>
                {sheet.setups.map((st) => (
                  <tr key={`${st.zone}-${st.page}`}>
                    <td className="text-fg-muted">{st.zone}</td>
                    <td className="text-fg">{st.page}</td>
                    <td className="text-fg-muted">{st.setups.filter((n) => n && n.toLowerCase() !== "empty").join(", ") || "empty"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
