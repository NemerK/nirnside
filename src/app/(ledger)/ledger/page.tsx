import Link from "next/link";
import { LedgerHead, Panel, Progress, Quiet, Row, ink } from "@/components/ledger/ui";
import { ResetCountdown } from "@/components/reset-countdown";
import { classColor } from "@/lib/classes";
import { formatNumber, timeAgo } from "@/lib/format";
import { gameRules, resetClock } from "@/lib/db/game-knowledge";
import { readAccountCompanions } from "@/lib/game/companions";
import { currentUnix, dailyResetHourUtc, nextEsoResetAt } from "@/lib/game/daily-reset";
import { roster } from "@/lib/party/data";
import { account, achievementsSummary, collectionsSummary, planProgress, rosterRows, treasury } from "@/lib/party/overview";

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

const c = (id: string, rest = "") => `/ledger/c/${encodeURIComponent(id)}${rest}`;

/** The account at a glance: what needs doing, what you hold, how far along you are. */
export default function LedgerOverview() {
  const a = account();
  const characters = roster();
  if (!a || characters.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-16">
        <LedgerHead
          title="Nothing saved yet"
          lead={
            a
              ? "Log a character out in game with the Nirnside Snapshot addon on, and they appear here."
              : "Nirnside hasn't read your account yet. Setup finds your ESO folder and installs the addons."
          }
        />
        <Link href="/ledger/setup" className="inline-block rounded-md bg-accent px-4 py-2 text-[14px] font-medium text-accent-fg">
          Open Setup
        </Link>
      </div>
    );
  }

  const now = currentUnix();
  const region = resetClock(a.region === "NA" ? "NA" : "EU");
  const rows = rosterRows(a);
  const money = treasury(a, characters);
  const col = safe(() => collectionsSummary(a), null);
  const ach = safe(() => achievementsSummary(), []);
  const plans = safe(() => planProgress(), []).filter((p) => p.all.total > 0);
  const companionMax = safe(() => gameRules().companionMaxLevel, 20);
  const companions = readAccountCompanions(a.companions ?? [], companionMax);

  // Attention: research to collect or start, and today's dailies still open.
  const attention = rows
    .map((r) => ({
      r,
      finished: r.research?.finished ?? 0,
      idle: r.research?.idle ?? 0,
      left: r.dailies ? Math.max(0, r.dailies.total - r.dailies.done) : null,
    }))
    .filter((x) => x.finished > 0 || x.idle > 0 || (x.left ?? 0) > 0)
    .sort((x, y) => y.finished - x.finished || y.idle - x.idle || (y.left ?? 0) - (x.left ?? 0));
  const idleTotal = attention.reduce((n, x) => n + x.idle, 0);
  const finishedTotal = attention.reduce((n, x) => n + x.finished, 0);
  const notSinceReset = rows.filter((r) => r.lastSeen != null && !r.dailies).length;
  const totalCp = Math.max(0, ...characters.map((ch) => ch.championPoints));

  return (
    <div>
      <LedgerHead
        title={a.displayName || "Your account"}
        lead={
          <>
            {characters.length} characters · {formatNumber(totalCp)} Champion Points · {a.region}
            {a.esoPlus ? " · ESO Plus" : ""}
          </>
        }
        aside={
          <p className="text-right text-[13px] text-fg-muted">
            Saved {timeAgo(a.lastSnapshot)}
            <span className="block text-[12px] text-fg-subtle">Everything here is as of the last save</span>
          </p>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <Panel
            title="Needs attention"
            meta={<ResetCountdown compact resetAt={nextEsoResetAt(now, region)} resetHourUtc={dailyResetHourUtc(region)} />}
            action={{ href: "/ledger/dailies", label: "All dailies" }}
            flush
          >
            {attention.length === 0 ? (
              <div className="px-4 py-4">
                <Quiet>Every research slot is busy and today&apos;s tracked dailies are done.</Quiet>
              </div>
            ) : (
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Character</th>
                    {finishedTotal > 0 ? <th className="num">Research done</th> : null}
                    <th className="num">Idle slots</th>
                    <th className="num">Dailies left</th>
                  </tr>
                </thead>
                <tbody>
                  {attention.map(({ r, finished, idle, left }) => (
                    <tr key={r.id}>
                      <td>
                        <Link href={c(r.id)} className="text-fg hover:text-accent">
                          {r.name}
                        </Link>
                      </td>
                      {finishedTotal > 0 ? (
                      <td className="num">
                        {finished > 0 ? (
                          <Link href={c(r.id, "/crafting")} className="text-ok hover:underline">
                            {finished}
                          </Link>
                        ) : (
                          <span className="text-fg-subtle">—</span>
                        )}
                      </td>
                      ) : null}
                      <td className="num">
                        {idle > 0 ? (
                          <Link href={c(r.id, "/crafting")} className="text-info hover:underline">
                            {idle}
                          </Link>
                        ) : (
                          <span className="text-fg-subtle">—</span>
                        )}
                      </td>
                      <td className="num">
                        {left != null && left > 0 ? left : <span className="text-fg-subtle">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {attention.length > 0 ? (
              <p className="border-t border-border px-4 py-2 text-[12.5px] text-fg-subtle">
                {finishedTotal > 0 ? `${finishedTotal} research ${finishedTotal === 1 ? "line" : "lines"} finished since logout · ` : ""}
                {idleTotal} idle {idleTotal === 1 ? "slot" : "slots"}
                {notSinceReset > 0 ? ` · ${notSinceReset} not logged in since the reset` : ""}
              </p>
            ) : null}
          </Panel>

          <Panel title="Characters" meta={`${characters.length} on the account`} action={{ href: "/ledger/characters", label: "Roster" }} flush>
            <div className="max-h-[34rem] overflow-auto">
              <table className="ledger-table">
                <thead className="sticky top-0 bg-surface">
                  <tr>
                    <th>Name</th>
                    <th>Class</th>
                    <th className="num">CP / level</th>
                    <th className="num">Gold</th>
                    <th className="num">Last logout</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Link href={c(r.id)} className={r.lastSeen == null ? "text-fg-muted hover:text-accent" : "text-fg hover:text-accent"}>
                          {r.name}
                        </Link>
                      </td>
                      <td style={{ color: ink(classColor(r.className)) }}>{r.className}</td>
                      <td className="num text-fg-muted">{r.level >= 50 ? formatNumber(r.championPoints) : `Lv ${r.level}`}</td>
                      <td className="num text-fg-muted">{r.gold == null ? "—" : formatNumber(r.gold)}</td>
                      <td className="num text-fg-subtle">{r.lastSeen == null ? "not yet" : timeAgo(r.lastSeen)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="space-y-5 lg:col-span-4">
          <Panel title="Treasury" action={{ href: "/ledger/inventory?view=currency", label: "Per character" }}>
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
          </Panel>

          {col ? (
            <Panel title="Collections" action={{ href: "/ledger/collections", label: "Open" }}>
              <div className="space-y-1">
                <Progress label="Set pieces" done={col.pieces.collected} total={col.pieces.total} href="/ledger/collections" />
                <Progress label="Outfit styles" done={col.styles.unlocked} total={col.styles.total} href="/ledger/collections?tab=styles" />
                {col.mythics.length > 0 ? (
                  <Progress label="Mythics" done={col.mythics.filter((m) => m.collected).length} total={col.mythics.length} />
                ) : null}
              </div>
              {col.closest.length > 0 ? (
                <div className="mt-3 border-t border-border pt-2.5">
                  <p className="mb-1 text-[12.5px] text-fg-subtle">Closest sets to finish</p>
                  <dl>
                    {col.closest.map((s) => (
                      <Row key={s.name} label={s.name} value={`${s.total - s.collected} left`} tone="text-fg-muted" />
                    ))}
                  </dl>
                </div>
              ) : null}
            </Panel>
          ) : null}

          {ach.length > 0 ? (
            <Panel title="Achievements" meta="content checklists" action={{ href: "/ledger/achievements", label: "Open" }}>
              <div className="space-y-1">
                {ach.map((t) => (
                  <Progress key={t.label} label={t.label} done={t.done} total={t.total} />
                ))}
              </div>
            </Panel>
          ) : null}

          {plans.length > 0 ? (
            <Panel title="Targets" meta="met / set" action={{ href: "/ledger/planner", label: "Planner" }}>
              <div className="space-y-1">
                {plans.map((p) => (
                  <Progress key={p.id} label={p.name} done={p.all.done} total={p.all.total} href={c(p.id, "/skills")} />
                ))}
              </div>
            </Panel>
          ) : null}

          {companions.length > 0 ? (
            <Panel title="Companions" meta={`level cap ${companionMax}`}>
              <dl>
                {companions.map((m) => (
                  <Row
                    key={m.name}
                    label={m.name}
                    note={m.rapport ?? undefined}
                    value={m.level == null ? "not out yet" : m.maxed ? "max" : `level ${m.level}`}
                    tone={m.maxed ? "text-ok" : "text-fg-muted"}
                  />
                ))}
              </dl>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
