import Link from "next/link";
import { Countdown } from "@/components/countdown";
import { DayLine, momentTone } from "@/components/lorebook/day-line";
import { Leaf, LoreHead, MomentDot, Progress, Quiet, Row, Shield, inWords } from "@/components/lorebook/ui";
import { classColor } from "@/lib/classes";
import { formatNumber, timeAgo } from "@/lib/format";
import { gameRules, resetClock } from "@/lib/db/game-knowledge";
import { readAccountCompanions } from "@/lib/game/companions";
import { currentUnix } from "@/lib/game/daily-reset";
import { readSky, type OrreryEvent } from "@/lib/orrery/events";
import { motionCharacters, roster } from "@/lib/party/data";
import { account, achievementsSummary, collectionsSummary, planProgress, rosterRows, treasury } from "@/lib/party/overview";

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

const page = (id: string, rest = "") => `/lorebook/c/${encodeURIComponent(id)}${rest}`;
/** How many characters "Needs your hand" lists before pointing at the Roster. */
const HAND_ROWS = 8;
/** How many moments past the reset "The day ahead" lists. */
const AFTER_ROWS = 5;

function Moment({ e, now, ready }: { e: OrreryEvent; now: number; ready: boolean }) {
  const body = (
    <>
      <MomentDot tone={momentTone(e, ready)} />
      <span className="min-w-0 flex-1 truncate text-[15px] text-fg">
        {e.characterName ? <span className="text-fg-muted">{e.characterName}: </span> : null}
        {e.label}
      </span>
      <span className={`shrink-0 text-[14px] ${ready ? "text-ok" : "text-fg-subtle"}`}>
        {ready ? (e.at < now - 60 ? `ready, ${timeAgo(e.at)}` : "ready") : `in ${inWords(e.at - now)}`}
      </span>
    </>
  );
  return e.href ? (
    <Link href={e.href} className="-mx-1.5 flex items-start gap-2.5 rounded px-1.5 py-1 hover:bg-surface-2/70">
      {body}
    </Link>
  ) : (
    <div className="-mx-1.5 flex items-start gap-2.5 px-1.5 py-1">{body}</div>
  );
}

/** The first page: what needs your hand, the day ahead, the company, and the account's holdings. */
export default function LorebookOverview() {
  const a = account();
  const characters = roster();
  if (!a || characters.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-16">
        <LoreHead
          title="An empty book"
          lead={
            a
              ? "Log a character out in game with the Nirnside Snapshot addon on, and their pages are written here."
              : "Nirnside hasn't read your account yet. Setup finds your ESO folder and installs the addons."
          }
        />
        <Link href="/lorebook/setup" className="inline-block rounded bg-accent px-4 py-2 text-[15px] text-accent-fg">
          Open Setup
        </Link>
      </div>
    );
  }

  const now = currentUnix();
  const clock = resetClock(a.region === "NA" ? "NA" : "EU");
  const sky = readSky(motionCharacters(), now, clock, page);
  const rows = rosterRows(a);
  const money = treasury(a, characters);
  const col = safe(() => collectionsSummary(a), null);
  const ach = safe(() => achievementsSummary(), []);
  const plans = safe(() => planProgress(), []).filter((p) => p.all.total > 0);
  const companionMax = safe(() => gameRules().companionMaxLevel, 20);
  const companions = readAccountCompanions(a.companions ?? [], companionMax);

  const hand = rows
    .map((r) => ({ r, finished: r.research?.finished ?? 0, idle: r.research?.idle ?? 0, left: r.dailies ? Math.max(0, r.dailies.total - r.dailies.done) : 0 }))
    .filter((x) => x.finished > 0 || x.idle > 0 || x.left > 0)
    .sort((x, y) => y.finished - x.finished || y.left - x.left || y.idle - x.idle);
  const idleTotal = hand.reduce((n, x) => n + x.idle, 0);
  const soon = sky.upcoming.filter((e) => e.at <= sky.resetAt);
  const after = sky.upcoming.filter((e) => e.at > sky.resetAt);
  const topCp = Math.max(0, ...characters.map((ch) => ch.championPoints));

  return (
    <div className="space-y-6">
      <LoreHead
        title={a.displayName ? `${a.displayName.replace(/^@/, "")}\u2019s lorebook` : "Your lorebook"}
        lead={
          <>
            {characters.length} characters · {formatNumber(topCp)} Champion Points · {a.region}
            {a.esoPlus ? " · ESO Plus" : ""}. Everything here is as of each character&apos;s last save.
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Leaf
          id="hand"
          title="Needs your hand"
          meta={[sky.ready.length > 0 ? `${sky.ready.length} ready` : null, idleTotal > 0 ? `${idleTotal} research ${idleTotal === 1 ? "slot" : "slots"} idle` : null].filter(Boolean).join(" · ") || undefined}
          action={{ href: "/lorebook/characters", label: "Roster" }}
          className="xl:col-span-7"
          flush
        >
          {sky.ready.length === 0 && hand.length === 0 ? (
            <div className="px-4 py-4">
              <Quiet>Nothing waits on you: every research slot is busy and today&apos;s tracked dailies are done.</Quiet>
            </div>
          ) : (
            <>
              {sky.ready.length > 0 ? (
                <div className="border-b border-border px-4 py-2.5">
                  {sky.ready.map((e, i) => (
                    <Moment key={i} e={e} now={now} ready />
                  ))}
                </div>
              ) : null}
              {hand.length > 0 ? (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Character</th>
                      <th className="num">Research done</th>
                      <th className="num">Idle slots</th>
                      <th className="num">Dailies left</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hand.slice(0, HAND_ROWS).map(({ r, finished, idle, left }) => (
                      <tr key={r.id}>
                        <td>
                          <Link href={page(r.id)} className="inline-flex items-center gap-2 text-fg hover:text-accent">
                            <Shield alliance={r.alliance} className={r.className} size={16} />
                            {r.name}
                          </Link>
                        </td>
                        <td className="num">
                          {finished > 0 ? (
                            <Link href={page(r.id, "/crafting")} className="text-ok hover:underline">
                              {finished}
                            </Link>
                          ) : (
                            <span className="text-fg-subtle">—</span>
                          )}
                        </td>
                        <td className="num">
                          {idle > 0 ? (
                            <Link href={page(r.id, "/crafting")} className="text-info hover:underline">
                              {idle}
                            </Link>
                          ) : (
                            <span className="text-fg-subtle">—</span>
                          )}
                        </td>
                        <td className="num">
                          {left > 0 ? (
                            <Link href={page(r.id)} className="hover:underline">
                              {left}
                            </Link>
                          ) : (
                            <span className="text-fg-subtle">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
              {hand.length > HAND_ROWS ? (
                <p className="border-t border-border px-4 py-2 text-[13px] text-fg-subtle">
                  and {hand.length - HAND_ROWS} more with idle slots, in the{" "}
                  <Link href="/lorebook/characters" className="text-accent hover:underline">
                    Roster
                  </Link>
                  .
                </p>
              ) : null}
            </>
          )}
        </Leaf>

        <Leaf title="The day ahead" meta="counted from each last save" action={{ href: "/lorebook/dailies", label: "Dailies" }} className="xl:col-span-5">
          <p className="mb-3 flex items-baseline gap-2">
            <Countdown to={sky.resetAt} className="font-display text-[34px] leading-none text-fg" />
            <span className="text-[14px] text-fg-subtle">until the daily reset</span>
          </p>
          <DayLine sky={sky} />
          <div className="mt-3">
            {soon.map((e, i) => (
              <Moment key={i} e={e} now={now} ready={false} />
            ))}
          </div>
          {after.length > 0 ? (
            <div className="mt-2 border-t border-border pt-2">
              <p className="mb-0.5 text-[13px] text-fg-subtle">After the reset</p>
              {after.slice(0, AFTER_ROWS).map((e, i) => (
                <Moment key={i} e={e} now={now} ready={false} />
              ))}
              {after.length > AFTER_ROWS ? (
                <p className="mt-1 text-[13px] text-fg-subtle">
                  and {after.length - AFTER_ROWS} more; the furthest is {inWords(after[after.length - 1].at - now)} away.
                </p>
              ) : null}
            </div>
          ) : null}
        </Leaf>
      </div>

      <section aria-labelledby="company">
        <div className="mb-2.5 flex items-baseline justify-between">
          <h2 id="company" className="lore-title text-[22px] text-fg">
            The company
          </h2>
          <Link href="/lorebook/characters" className="text-[14px] text-accent hover:underline">
            Roster and skill lines
          </Link>
        </div>
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {rows.map((r) => {
            const known = r.lastSeen != null;
            const left = r.dailies ? Math.max(0, r.dailies.total - r.dailies.done) : null;
            const notes = !known
              ? "not saved yet"
              : [
                  r.research && r.research.finished > 0 ? `${r.research.finished} research done` : null,
                  left != null && left > 0 ? `${left} dailies left` : null,
                  r.research && r.research.idle > 0 ? `${r.research.idle} idle` : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || `saved ${timeAgo(r.lastSeen)}`;
            return (
              <li key={r.id}>
                <Link href={page(r.id)} className="lore-leaf flex items-center gap-3 px-3 py-2">
                  <Shield alliance={r.alliance} className={r.className} size={30} unknown={!known} />
                  <span className="min-w-0 flex-1">
                    <span className={`font-display block truncate text-[19px] leading-tight ${known ? "text-fg" : "text-fg-muted"}`}>{r.name}</span>
                    <span className="block truncate text-[13px] text-fg-muted">
                      <span style={{ color: `color-mix(in oklab, ${classColor(r.className) ?? "var(--fg-muted)"} 62%, var(--fg))` }}>{r.className}</span> · {notes}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-[15px] text-fg">
                    {r.level >= 50 ? formatNumber(r.championPoints) : r.level}
                    <span className="block text-[11.5px] text-fg-subtle">{r.level >= 50 ? "CP" : "level"}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        <Leaf title="Treasury" action={{ href: "/lorebook/inventory?view=currency", label: "Per character" }}>
          <dl>
            <Row label="Gold" value={formatNumber(money.gold)} tone="text-gold" note={`${formatNumber(money.bankGold)} in the bank`} />
            {money.currencies.map((cur) => (
              <Row
                key={cur.key}
                label={cur.label}
                value={
                  <>
                    {formatNumber(cur.value)}
                    {cur.cap ? <span className="text-fg-subtle"> / {formatNumber(cur.cap)}</span> : null}
                  </>
                }
              />
            ))}
          </dl>
        </Leaf>

        {col ? (
          <Leaf title="Collections" action={{ href: "/lorebook/collections", label: "Open" }}>
            <div className="space-y-1">
              <Progress label="Set pieces" done={col.pieces.collected} total={col.pieces.total} href="/lorebook/collections" />
              <Progress label="Outfit styles" done={col.styles.unlocked} total={col.styles.total} href="/lorebook/collections?tab=styles" />
              {col.mythics.length > 0 ? <Progress label="Mythics" done={col.mythics.filter((m) => m.collected).length} total={col.mythics.length} /> : null}
            </div>
            {col.closest.length > 0 ? (
              <div className="mt-3 border-t border-border pt-2">
                <p className="mb-0.5 text-[13px] text-fg-subtle">Closest sets to finish</p>
                <dl>
                  {col.closest.map((s) => (
                    <Row key={s.name} label={s.name} value={`${s.total - s.collected} left`} tone="text-fg-muted" />
                  ))}
                </dl>
              </div>
            ) : null}
          </Leaf>
        ) : null}

        <div className="space-y-5">
          {ach.length > 0 ? (
            <Leaf title="Achievements" action={{ href: "/lorebook/achievements", label: "Open" }}>
              <div className="space-y-1">
                {ach.map((t) => (
                  <Progress key={t.label} label={t.label} done={t.done} total={t.total} />
                ))}
              </div>
            </Leaf>
          ) : null}
          {companions.length > 0 ? (
            <Leaf title="Companions" meta={`level cap ${companionMax}`}>
              <dl>
                {companions.map((m) => (
                  <Row key={m.name} label={m.name} note={m.rapport ?? undefined} value={m.level == null ? "not out yet" : m.maxed ? "max" : `level ${m.level}`} tone={m.maxed ? "text-ok" : "text-fg-muted"} />
                ))}
              </dl>
            </Leaf>
          ) : null}
        </div>

        <Leaf title="Targets" meta={plans.length > 0 ? "met / set" : undefined} action={{ href: "/lorebook/planner", label: "Planner" }}>
          {plans.length === 0 ? (
            <Quiet>No targets yet. Set some in the Planner and each character&apos;s progress shows here.</Quiet>
          ) : (
            <div className="space-y-1">
              {plans.slice(0, 8).map((p) => (
                <Progress key={p.id} label={p.name} done={p.all.done} total={p.all.total} color="var(--rank-mandatory)" href={page(p.id, "/skills")} />
              ))}
              {plans.length > 8 ? <p className="pt-1 text-[13px] text-fg-subtle">and {plans.length - 8} more in the Planner</p> : null}
            </div>
          )}
        </Leaf>
      </div>
    </div>
  );
}
