import Link from "next/link";
import { notFound } from "next/navigation";
import { momentTone } from "@/components/lorebook/day-line";
import { Panel, Meter, MomentDot, Quiet, Ring, Row, inWords } from "@/components/lorebook/ui";
import { EquippedPanel } from "@/components/party/equipped-panel";
import { TodayPanel } from "@/components/party/today-panel";
import { CharacterStatus } from "@/components/party/character-status";
import { CharacterSheet as SheetPanel } from "@/components/party/character-sheet";
import { HoverTip } from "@/components/party/hover-tip";
import { EsoText } from "@/components/eso-text";
import { ResetCountdown } from "@/components/reset-countdown";
import { RolePicker } from "@/components/role-picker";
import { SortableTable } from "@/components/sortable-table";
import { countDown } from "@/lib/game/addons";
import { idleSlots } from "@/lib/game/research";
import { getCharacter } from "@/lib/db/queries";
import { formatNumber, timeAgo } from "@/lib/format";
import { characterOverview } from "@/lib/party/character";
import { DAILY_TRACKABLES } from "@/lib/party/daily-tracking";
import { TIER_COLOR, TIER_LABEL } from "@/lib/goals/types";
import { constellationColor, tradeskillColor } from "@/lib/ui/game-colors";
import { formatTimeLeft } from "@/lib/today/present";

export const dynamic = "force-dynamic";

/** Targets sort mandatory first. */
const TIER_ORDER = { essential: 0, optional: 1, completionist: 2 } as const;

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** One character's first page: what's on a timer, what they wear, what's left to level, today, research, and the sheet. */
export default async function LorebookCharacter({ params }: PageProps<"/lorebook/c/[id]">) {
  const { id } = await params;
  const c = safe(() => getCharacter(decodeURIComponent(id)), null);
  if (!c) notFound();

  if (c.lastSeen == null) {
    return (
      <Panel>
        <p className="py-6 text-center text-fg-muted">
          {c.name}&apos;s banner is raised once they log out (or <code className="rounded-sm bg-surface-2 px-1">/reloadui</code>) with the
          Nirnside Snapshot addon on. Their skills, gear, research and dailies fill in then.
        </p>
      </Panel>
    );
  }

  const o = characterOverview(c, "/lorebook");
  const { base, now, sheet, roles, assigned, rules, reading, equipped, dailies, tracking, research, motion } = o;
  const { capped, maxed, leveling } = o.lines;
  const elapsed = Math.max(0, now - c.lastSeen);
  const running = research.inProgress.map((r) => ({ ...r, left: countDown(r.remainingSeconds, elapsed) }));
  const spent = sheet.champion.map((d) => ({ value: d.spent, color: constellationColor(d.discipline) ?? "var(--meter)", title: `${d.discipline}: ${d.spent}` }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] text-fg-muted">
        {reading.mundus.blessings.length > 0 ? (
          <span>
            Born under{" "}
            {reading.mundus.blessings.map((m, i) => (
              <span key={m.name}>
                {i > 0 ? " and " : null}
                {m.text || m.amount ? (
                  <HoverTip
                    tip={
                      <>
                        {m.amount ? <span className="block text-[14px] text-fg">{m.amount}</span> : null}
                        {m.text ? (
                          <span className="mt-0.5 block text-[14px] text-fg-muted">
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
                {m.amount ? <span className="text-fg-subtle"> ({m.amount})</span> : null}
              </span>
            ))}
          </span>
        ) : null}
        <RolePicker characterId={c.id} assigned={assigned} roles={roles} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Panel title="Equipped" meta="hover a piece for its set" action={{ href: `${base}/gear`, label: "Gear and setups" }} className="xl:col-span-8">
          {equipped.any ? (
            <EquippedPanel armor={equipped.armor} jewelry={equipped.jewelry} front={equipped.front} back={equipped.back} sets={equipped.sets} />
          ) : (
            <Quiet>No gear captured on the last save.</Quiet>
          )}
        </Panel>

        <Panel
          title="On a timer"
          meta={o.idleSlots > 0 ? `${o.idleSlots} research ${o.idleSlots === 1 ? "slot" : "slots"} idle` : undefined}
          action={{ href: `${base}/crafting`, label: "Research" }}
          className="xl:col-span-4"
        >
          {motion.length === 0 ? (
            <Quiet>Nothing running: no research, no riding lesson due, no buff with an end.</Quiet>
          ) : (
            <ul>
              {motion.map((e, i) => {
                const ready = e.at <= now;
                return (
                  <li key={i}>
                    <Link href={e.href || base} className="-mx-1.5 flex items-start gap-2.5 px-1.5 py-1 hover:bg-surface-2/70">
                      <MomentDot tone={momentTone(e, ready)} />
                      <span className="min-w-0 flex-1 truncate text-[15px] text-fg">{e.label}</span>
                      <span className={`shrink-0 text-[14px] ${ready ? "text-ok" : "text-fg-subtle"}`}>
                        {ready ? (e.at < now - 60 ? `ready, ${timeAgo(e.at)}` : "ready") : `in ${inWords(e.at - now)}`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel
          title="Skill lines"
          meta={capped > 0 ? `${maxed} of ${capped} at their cap` : undefined}
          action={{ href: `${base}/skills`, label: "All skills" }}
          className="xl:col-span-7"
          flush
        >
          {leveling.length === 0 ? (
            <div className="px-4 py-3.5">
              <Quiet>{capped > 0 ? "Every skill line is at its cap." : "No skill lines captured yet."}</Quiet>
            </div>
          ) : (
            <div className="max-h-[25rem] overflow-y-auto">
              <SortableTable
                caption="Skill lines still leveling"
                filters={[...(Object.keys(TIER_ORDER) as (keyof typeof TIER_ORDER)[]).map((t) => ({ id: t, label: TIER_LABEL[t] })), { id: "none", label: "No target" }]}
                headClassName="sticky top-0 z-10 bg-surface"
                columns={[
                  { label: "Line" },
                  { label: "Target" },
                  { label: "Rank", num: true },
                  { label: "Progress", hideLabel: true, className: "w-[30%]", title: "Sort by how far along the line is" },
                ]}
                rows={leveling.map((l) => ({
                  key: l.name,
                  tags: [l.tier ?? "none"],
                  sort: [l.name, l.tier ? TIER_ORDER[l.tier] : null, l.rank, l.cap ? l.rank / l.cap : null],
                  cells: [
                    <>
                      <Link href={`${base}/skills?line=${encodeURIComponent(l.name)}`} className="text-fg hover:text-accent">
                        {l.name}
                      </Link>
                      <span className="block text-[12.5px] text-fg-subtle">{l.category}</span>
                    </>,
                    <span key="tier" className="text-[14px]" style={{ color: l.tier ? TIER_COLOR[l.tier] : undefined }}>
                      {l.tier ? TIER_LABEL[l.tier] : <span className="text-fg-subtle">—</span>}
                    </span>,
                    <>
                      {l.rank}
                      <span className="text-fg-subtle"> / {l.cap}</span>
                    </>,
                    <Meter key="meter" value={l.rank} max={l.cap ?? 1} color={l.tier ? TIER_COLOR[l.tier] : undefined} label={`${l.name} rank`} />,
                  ],
                }))}
              />
            </div>
          )}
        </Panel>

        <Panel
          title="Today"
          meta={<ResetCountdown compact resetAt={o.resetAt} resetHourUtc={o.resetHourUtc} />}
          action={{ href: "/lorebook/dailies", label: "Everyone" }}
          className="xl:col-span-5"
        >
          <TodayPanel characterId={c.id} characterName={c.name} rows={o.today} scanned={dailies.scanned} trackables={DAILY_TRACKABLES} tracked={tracking.keys} own={tracking.own} />
        </Panel>

        <Panel title="Research" meta="keeps running after logout" action={{ href: `${base}/crafting`, label: "Crafting" }} className="xl:col-span-7" flush>
          {research.crafts.length === 0 ? (
            <div className="px-4 py-3.5">
              <Quiet>No research captured yet.</Quiet>
            </div>
          ) : (
            <SortableTable
              caption="Research"
              columns={[{ label: "Craft" }, { label: "Traits", num: true }, { label: "Slots", title: "Sort by idle slots, then soonest finish" }]}
              rows={research.crafts.map((cr) => {
                const mine = running.filter((r) => r.craftName === cr.name);
                const idle = idleSlots(cr);
                const soonest = mine.reduce<number | null>((m, r) => (r.left == null ? m : m == null ? r.left : Math.min(m, r.left)), null);
                return {
                  key: cr.name,
                  // Idle slots first (they need you), then the research finishing soonest.
                  sort: [cr.name, cr.known, idle > 0 ? -idle * 1e9 : soonest],
                  cells: [
                    <span key="craft" style={{ color: tradeskillColor(cr.craft) }}>
                      {cr.name}
                    </span>,
                    <span key="known" className="text-fg-muted">
                      {cr.known}
                      <span className="text-fg-subtle"> / {cr.total}</span>
                    </span>,
                    <span key="slots" className="block text-[14px]">
                      {mine.map((r) => (
                        <span key={`${r.line}-${r.trait}`} className="block">
                          <span className={r.left === 0 ? "text-ok" : "text-fg-muted"}>
                            {r.line}, {r.trait}
                          </span>{" "}
                          <span className="text-fg-subtle">{r.left === 0 ? "done" : r.left == null ? "" : formatTimeLeft(r.left)}</span>
                        </span>
                      ))}
                      {idle > 0 ? (
                        <span className="block text-info">
                          {idle} of {cr.maxSlots} idle
                        </span>
                      ) : null}
                      {mine.length === 0 && idle === 0 ? <span className="text-fg-subtle">—</span> : null}
                    </span>,
                  ],
                };
              })}
            />
          )}
        </Panel>

        <div className="space-y-5 xl:col-span-5">
          <Panel title="Champion Points" action={{ href: `${base}/champion`, label: "Constellations" }}>
            {sheet.champion.length === 0 ? (
              <Quiet>No Champion Points captured.</Quiet>
            ) : (
              <div className="flex items-start gap-5">
                <Ring parts={spent} size={84} stroke={7} label="Champion Points spent, by discipline">
                  <span className="font-display text-[17px] text-fg">{formatNumber(spent.reduce((n, p) => n + p.value, 0))}</span>
                </Ring>
                <div className="grid min-w-0 flex-1 grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
                  {sheet.champion.map((d) => {
                    const tone = constellationColor(d.discipline) ?? "var(--fg-muted)";
                    return (
                      <section key={d.discipline} className="min-w-0">
                        <h3 className="flex items-baseline justify-between gap-2 text-[14px]">
                          <span style={{ color: tone }}>{d.discipline}</span>
                          <span className="text-fg-subtle">{formatNumber(d.spent)}</span>
                        </h3>
                        <ul className="text-[13.5px] text-fg">
                          {d.slotted.length === 0 ? <li className="text-fg-subtle">nothing slotted</li> : d.slotted.map((s) => <li key={s} className="truncate">{s}</li>)}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              </div>
            )}
          </Panel>
          <Panel title="Craft" action={{ href: `${base}/crafting`, label: "Motifs, recipes, plans" }}>
            <dl>
              <Row label="Motif chapters" value={`${formatNumber(sheet.motifs.known)} / ${formatNumber(sheet.motifs.total)}`} />
              <Row label="Recipes" value={`${formatNumber(sheet.recipes.known)} / ${formatNumber(sheet.recipes.total)}`} />
              <Row label="Furnishing plans" value={`${formatNumber(sheet.plans.known)} / ${formatNumber(sheet.plans.total)}`} />
            </dl>
          </Panel>
        </div>

        <Panel title="On the character" meta="as of the last save" className="xl:col-span-12">
          <CharacterStatus reading={reading} skyshardsPerPoint={rules.skyshardsPerPoint} />
        </Panel>

        <Panel title="Character sheet" meta={reading.stats ? "as the game's Stats window showed it" : undefined} className="xl:col-span-12">
          <SheetPanel stats={reading.stats} bars={reading.skillBars} />
        </Panel>

        {sheet.setups.length > 0 ? (
          <Panel title="Wizard's Wardrobe setups" meta="plans, not what's worn" action={{ href: `${base}/gear#setups`, label: "Gear and setups" }} className="xl:col-span-12" flush>
            <SortableTable
              caption="Wizard's Wardrobe setups"
              columns={[{ label: "Zone" }, { label: "Page" }, { label: "Setups" }]}
              rows={sheet.setups.map((st) => {
                const names = st.setups.filter((n) => n && n.toLowerCase() !== "empty").join(", ");
                return {
                  key: `${st.zone}-${st.page}`,
                  sort: [st.zone, st.page, names || null],
                  cells: [
                    <span key="zone" className="text-fg-muted">
                      {st.zone}
                    </span>,
                    st.page,
                    <span key="setups" className="text-fg-muted">
                      {names || "empty"}
                    </span>,
                  ],
                };
              })}
            />
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
