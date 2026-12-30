import { carriedAmount } from "@/lib/game/currencies";
import { countDown } from "@/lib/game/addons";
import { idleSlots as idleSlots_ } from "@/lib/game/research";
import { readCharacter } from "@/lib/game/understand";
import { abilityLines, classLines, gameRules, lineCap, mundusTexts, resetClock } from "@/lib/db/game-knowledge";
import { notFound } from "next/navigation";
import { Droplet, Moon } from "lucide-react";
import { Empty, Module } from "@/components/party/module";
import { CharacterPlan } from "@/components/plan/character-plan";
import { characterPlan } from "@/lib/party/plan";
import { RolePicker } from "@/components/role-picker";
import { ResetCountdown } from "@/components/reset-countdown";
import { getAccount, getCharacter, getDataSource } from "@/lib/db/queries";
import { listAssignments, listRoles } from "@/lib/db/roles";
import { rolesForCharacter } from "@/lib/roles/filter";
import { classColor } from "@/lib/classes";
import { ALLIANCE_ACCENT, formatNumber } from "@/lib/format";
import { currentUnix, dailyResetHourUtc, nextEsoResetAt } from "@/lib/game/daily-reset";
import { communityPledgesForUnix } from "@/lib/game/pledges";
import { presentCharacterDailies } from "@/lib/dailies/present";
import { presentSheet } from "@/lib/party/sheet";
import { EquippedPanel } from "@/components/party/equipped-panel";
import { HoverTip } from "@/components/party/hover-tip";
import { TodayPanel } from "@/components/party/today-panel";
import { presentEquipped, todayRows } from "@/lib/party/character";
import { CharacterStatus } from "@/components/party/character-status";
import { CharacterSheet as SheetPanel } from "@/components/party/character-sheet";
import { EsoText } from "@/components/eso-text";
import { DAILY_TRACKABLES, trackedFor } from "@/lib/party/daily-tracking";
import { getDailyTracking } from "@/lib/db/daily-tracking";
import { getCPStars } from "@/lib/db/catalog-queries";
import { presentResearch } from "@/lib/knowledge/present";
import { constellationColor } from "@/lib/ui/game-colors";
import { Ago, TimeLeft } from "@/components/live-time";
import { vampireWords } from "@/lib/game/curses";

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export default async function CharacterSheet({ params }: PageProps<"/party/c/[id]">) {
  const { id } = await params;
  const c = safe(() => getCharacter(decodeURIComponent(id)), null);
  if (!c) notFound();

  const now = currentUnix();
  const account = safe(() => getAccount(), null);
  // The game's reset hour from the save; the megaserver's reference hour until then.
  const region = resetClock(account?.region === "NA" ? "NA" : "EU");
  const isSample = safe(() => getDataSource(), null)?.kind === "sample";
  const color = classColor(c.class) ?? "#b46ad4";
  const known = c.lastSeen != null;
  const sheet = presentSheet(c, now);
  const roles = safe(() => listRoles(), []);
  const assigned = safe(() => rolesForCharacter(c.id, roles, listAssignments()), []);

  const dailies = presentCharacterDailies(c, now, {
    treatAsFresh: isSample,
    todayPledges: communityPledgesForUnix(now, region),
    region,
  });

  const base = `/party/c/${encodeURIComponent(c.id)}`;

  // The plan for this character, as the Planner reads it, then the lines no target covers.
  const plan = characterPlan(c, sheet.lines, lineCap);
  const capped = sheet.lines.filter((l) => l.cap != null);
  const maxed = capped.filter((l) => l.rank >= (l.cap ?? 0)).length;

  // Today: the dailies this character tracks.
  const tracking = trackedFor(safe(() => getDailyTracking(), { account: null, characters: {} }), c.id);
  const today = todayRows(dailies);

  // Champion Points: slotted stars in their discipline's color, with what each does.
  const starText = new Map(
    safe(() => getCPStars(), []).map((r) => [r.entry.name.toLowerCase(), r.entry.description] as const),
  );
  // What each star's points give now, as the Champion window says it (snapshot 0.9.46+).
  const starBonus = new Map(
    c.champion.flatMap((d) => d.stars).filter((s) => s.bonus).map((s) => [s.name.toLowerCase(), { bonus: s.bonus!, points: s.points }] as const),
  );

  // Research: every slot, running or idle. Research keeps going after logout.
  const research = presentResearch(c.research);
  const elapsed = c.lastSeen != null ? Math.max(0, now - c.lastSeen) : 0;
  const running = research.inProgress.map((r) => ({ ...r, left: countDown(r.remainingSeconds, elapsed) }));
  const idleSlots = research.crafts.reduce((n, cr) => n + idleSlots_(cr), 0);
  // One reading of the character through the game model.
  // The game's caps and timers from the latest save (reference until then).
  const rules = gameRules();
  const reading = readCharacter(c, safe(classLines, new Map()), safe(abilityLines, new Map()), { rules, mundus: safe(mundusTexts, []), companions: safe(() => getAccount()?.companions ?? [], []) }, now);
  const equipped = presentEquipped(c, reading);

  const stat = (label: string, value: string, tone = "text-fg") => (
    <div className="text-right">
      <dt className="text-[11px] text-fg-subtle">{label}</dt>
      <dd className={`font-display text-[22px] leading-none tabular-nums ${tone}`}>{value}</dd>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[1400px]">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="min-w-0">
          <h1 data-character-name className="font-display text-[30px] leading-tight text-fg">{c.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[13px] text-fg-muted">
            <span>
              {c.race} <span style={{ color }}>{c.class}</span> ·{" "}
              <span style={{ color: ALLIANCE_ACCENT[c.alliance] }}>{c.alliance}</span>
              {reading.mundus.blessings.map((m) => (
                <span key={m.name}>
                  {" · "}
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
                          {m.amountFrom === "catalog" ? (
                            <span className="mt-1 block text-[12px] text-fg-subtle">The stone&apos;s base amount; this character&apos;s own shows after its next save.</span>
                          ) : null}
                        </>
                      }
                    >
                      <span className="cursor-help underline decoration-dotted underline-offset-2">{m.name}</span>
                    </HoverTip>
                  ) : (
                    m.name
                  )}
                </span>
              ))}
              {known ? <span className="text-fg-subtle"> · last logout <Ago at={c.lastSeen} /></span> : null}
            </span>
            {c.vampire.isVampire ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[12px]" title="As of this character's last save">
                <Droplet className="h-3 w-3 text-danger" /> {vampireWords(c.vampire.stage)}
              </span>
            ) : null}
            {c.werewolf.isWerewolf ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[12px]">
                <Moon className="h-3 w-3 text-info" /> Werewolf
              </span>
            ) : null}
            <RolePicker characterId={c.id} assigned={assigned} roles={roles} />
          </div>
        </div>
        <dl className="flex flex-wrap gap-x-7 gap-y-2">
          {c.level >= 50 ? stat("Champion Points", formatNumber(c.championPoints)) : stat("Level", String(c.level))}
          {known ? stat("Gold", formatNumber(c.gold ?? 0), "text-gold") : null}
          {known && (c.alliancePoints ?? 0) > 0 ? stat("Alliance Points", formatNumber(c.alliancePoints ?? 0)) : null}
          {known && (c.telVar ?? 0) > 0 ? stat("Tel Var", formatNumber(c.telVar ?? 0)) : null}
          {(carriedAmount(c, "writVouchers") ?? 0) > 0 ? stat("Writ Vouchers", formatNumber(carriedAmount(c, "writVouchers") ?? 0)) : null}
        </dl>
      </header>

      {!known ? (
        <div className="party-module px-6 py-10 text-center">
          <h2 className="font-display text-3xl text-fg">Waiting for {c.name}</h2>
          <p className="mx-auto mt-3 max-w-lg text-fg-muted">
            Nirnside only knows a character after they log out (or <code className="rounded bg-surface-2 px-1">/reloadui</code>) with the
            Nirnside Snapshot addon on. Log in on {c.name} once and their skills, gear, research and dailies fill in here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12">
          <Module title="Equipped" href={`${base}/gear`} hrefLabel="Gear and setups" meta="hover a piece" className="md:col-span-2 xl:col-span-5">
            {equipped.any ? (
              <EquippedPanel armor={equipped.armor} jewelry={equipped.jewelry} front={equipped.front} back={equipped.back} sets={equipped.sets} />
            ) : (
              <Empty>No gear captured on the last logout.</Empty>
            )}
          </Module>

          <Module
            title="Skill lines"
            href={`${base}/skills`}
            hrefLabel="All skills"
            meta={capped.length > 0 ? `${maxed} of ${capped.length} maxed` : undefined}
            className="xl:col-span-4"
          >
            <div className="-mx-1.5 max-h-[23rem] overflow-y-auto px-1.5">
              <CharacterPlan name={c.name} standing={plan.standing} icons={plan.icons} untargeted={plan.untargeted} base={base} plannerHref="/party/planner" anyLines={sheet.lines.length > 0} />
            </div>
          </Module>

          <Module
            title="Today"
            href="/party/dailies"
            hrefLabel="Everyone"
            meta={<ResetCountdown compact resetAt={nextEsoResetAt(now, region)} resetHourUtc={dailyResetHourUtc(region)} />}
            className="xl:col-span-3"
          >
            <TodayPanel
              characterId={c.id}
              characterName={c.name}
              rows={today}
              scanned={dailies.scanned}
              trackables={DAILY_TRACKABLES}
              tracked={tracking.keys}
              own={tracking.own}
            />
          </Module>

          <Module
            title="On the character"
            meta={c.lastSeen != null ? <>as of the last save, <Ago at={c.lastSeen} /></> : undefined}
            className="md:col-span-2 xl:col-span-12"
          >
            <CharacterStatus reading={reading} now={now} skyshardsPerPoint={rules.skyshardsPerPoint} />
          </Module>

          <Module
            title="Character sheet"
            meta={reading.stats ? "as the game's Stats window showed it at the save" : undefined}
            className="md:col-span-2 xl:col-span-12"
          >
            <SheetPanel stats={reading.stats} bars={reading.skillBars} />
          </Module>

          <Module title="Champion Points" href={`${base}/champion`} hrefLabel="Constellations" meta="hover a star" className="md:col-span-2 xl:col-span-7">
            {sheet.champion.length === 0 ? (
              <Empty>No Champion Points captured.</Empty>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {sheet.champion.map((d) => {
                  const tone = constellationColor(d.discipline) ?? "var(--fg-muted)";
                  return (
                    <section key={d.discipline}>
                      <h3 className="mb-2 flex items-baseline justify-between gap-2 border-b pb-1.5" style={{ borderColor: `color-mix(in srgb, ${tone} 35%, transparent)` }}>
                        <span className="text-[13px] font-medium" style={{ color: tone }}>
                          {d.discipline}
                        </span>
                        <span className="text-[12px] tabular-nums text-fg-subtle">{formatNumber(d.spent)} spent</span>
                      </h3>
                      {d.slotted.length === 0 ? (
                        <p className="text-[12px] text-fg-subtle">Nothing slotted</p>
                      ) : (
                        <ul className="flex flex-wrap gap-1.5">
                          {d.slotted.map((star) => (
                            <li key={star}>
                              <HoverTip
                                tip={
                                  <>
                                    <span className="block font-medium" style={{ color: tone }}>
                                      {star}
                                    </span>
                                    <span className="mt-1 block text-fg-muted">
                                      {starText.get(star.toLowerCase()) ? (
                                        <EsoText text={starText.get(star.toLowerCase())!} />
                                      ) : (
                                        "No description in the Library yet. A catalog scan in game adds it."
                                      )}
                                    </span>
                                    {starBonus.get(star.toLowerCase()) ? (
                                      <span className="mt-1.5 block border-t border-border pt-1.5 text-fg">
                                        <span className="text-fg-subtle">With {starBonus.get(star.toLowerCase())!.points} points: </span>
                                        <EsoText text={starBonus.get(star.toLowerCase())!.bonus} />
                                      </span>
                                    ) : null}
                                  </>
                                }
                              >
                                <span
                                  tabIndex={0}
                                  className="inline-block cursor-default rounded-lg px-2 py-1 text-[12px] text-fg"
                                  style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${tone} 35%, transparent)` }}
                                >
                                  {star}
                                </span>
                              </HoverTip>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </Module>

          <Module
            title="Research"
            href={`${base}/crafting`}
            hrefLabel="Traits, motifs, recipes"
            meta={research.crafts.length > 0 ? (idleSlots > 0 ? `${idleSlots} idle ${idleSlots === 1 ? "slot" : "slots"}` : "every slot busy") : undefined}
            className="xl:col-span-5"
          >
            {research.crafts.length === 0 ? (
              <Empty>No research captured yet.</Empty>
            ) : (
              <ul className="space-y-2.5">
                {research.crafts.map((cr) => {
                  const mine = running.filter((r) => r.craftName === cr.name);
                  const idle = idleSlots_({ ...cr, researching: mine.length });
                  return (
                    <li key={cr.name}>
                      <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
                        <span className="text-fg">{cr.name}</span>
                        <span className="text-[12px] tabular-nums text-fg-subtle">
                          {cr.known}/{cr.total} traits
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {mine.map((r) => (
                          <span
                            key={`${r.line}-${r.trait}`}
                            className={`rounded-md px-2 py-0.5 text-[12px] ${r.left === 0 ? "bg-ok/15 text-ok" : "bg-surface-2 text-fg-muted"}`}
                            title={`${r.line} ${r.trait}`}
                          >
                            {r.line} · {r.trait}{" "}
                            <span className="tabular-nums">{r.left == null ? "" : <TimeLeft at={now + r.left} done="done" />}</span>
                          </span>
                        ))}
                        {Array.from({ length: idle }, (_, i) => (
                          <span key={`idle-${i}`} className="rounded-md border border-dashed border-info/50 px-2 py-0.5 text-[12px] text-info">
                            Idle slot
                          </span>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Module>

          {sheet.setups.length > 0 ? (
            <Module title="Setups" href={`${base}/gear#setups`} hrefLabel="Wizard's Wardrobe" className="md:col-span-2 xl:col-span-12">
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
            </Module>
          ) : null}
        </div>
      )}
    </div>
  );
}
