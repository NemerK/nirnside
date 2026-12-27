import Link from "next/link";
import { Countdown } from "@/components/countdown";
import { LiveSkyDial } from "@/components/live-sky";
import type { DialBody } from "@/components/orrery/sky-dial";
import { Figure, Meter, Pane, Quiet, Ring } from "@/components/orrery/ui";
import { GameIcon } from "@/components/game-icon";
import { classColor, classIcon } from "@/lib/classes";
import { formatNumber } from "@/lib/format";
import { resetClock } from "@/lib/db/game-knowledge";
import { currentUnix } from "@/lib/game/daily-reset";
import { readSky, type OrreryEvent } from "@/lib/orrery/events";
import { motionCharacters, roster } from "@/lib/party/data";
import { account, achievementsSummary, collectionsSummary, planProgress, rosterRows, treasury } from "@/lib/party/overview";
import { tradeskillColor } from "@/lib/ui/game-colors";
import { Ago, Away, Until } from "@/components/live-time";

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

const page = (id: string, rest = "") => `/orrery/c/${encodeURIComponent(id)}${rest}`;

function eventTone(e: OrreryEvent): string | undefined {
  if (e.kind === "research") return tradeskillColor(e.craft ?? "");
  if (e.kind === "riding") return "var(--info)";
  if (e.kind === "reset") return "var(--star)";
  return undefined;
}

function EventRow({ e, ready }: { e: OrreryEvent; ready: boolean }) {
  const tone = ready ? "var(--aurora)" : (eventTone(e) ?? "var(--fg-muted)");
  const body = (
    <>
      <span className="mt-[7px] h-2 w-2 shrink-0 rounded-full" style={{ background: tone, boxShadow: `0 0 8px ${tone}` }} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] text-fg">
          {e.characterName ? <span className="text-fg-muted">{e.characterName}: </span> : null}
          {e.label}
        </span>
      </span>
      <span className={`shrink-0 text-[13px] tabular-nums ${ready ? "text-ok" : "text-fg-subtle"}`}>
        <Until at={e.at} />
      </span>
    </>
  );
  return e.href ? (
    <Link href={e.href} className="-mx-2 flex items-start gap-3 rounded-xl px-2 py-1.5 hover:bg-surface-2/60">
      {body}
    </Link>
  ) : (
    <div className="-mx-2 flex items-start gap-3 px-2 py-1.5">{body}</div>
  );
}

/** The sky: the day as a dial, what's coming, and every character one click away. */
export default function OrrerySky() {
  const a = account();
  const characters = roster();
  if (!a || characters.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-24 text-center">
        <h1 className="font-display text-[44px] leading-tight text-fg">A clear sky</h1>
        <p className="mt-3 text-fg-muted">
          {a
            ? "Log a character out in game with the Nirnside Snapshot addon on, and they take their place here."
            : "Nirnside hasn't read your account yet. Setup finds your ESO folder and installs the addons."}
        </p>
        <Link href="/orrery/setup" className="mt-6 inline-block rounded-full bg-accent px-5 py-2 text-[14px] font-medium text-accent-fg">
          Open Settings
        </Link>
      </div>
    );
  }

  const now = currentUnix();
  const clock = resetClock(a.region === "NA" ? "NA" : "EU");
  const sky = readSky(motionCharacters(), now, clock, page);
  const bodies: DialBody[] = characters
    .filter((c) => c.lastSeen != null)
    .map((c) => ({ id: c.id, name: c.name, className: c.class, color: classColor(c.class) ?? "var(--fg-muted)", lastSeen: c.lastSeen!, href: page(c.id) }));
  const rows = rosterRows(a);
  const money = treasury(a, characters);
  const col = safe(() => collectionsSummary(a), null);
  const ach = safe(() => achievementsSummary(), []);
  const plans = safe(() => planProgress(), []).filter((p) => p.all.total > 0);
  const soon = sky.upcoming.filter((e) => e.at - now < 86_400);
  const later = sky.upcoming.length - soon.length;
  const totalCp = characters.reduce((n, c) => n + c.championPoints, 0) / Math.max(1, characters.length);

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 items-center gap-8 xl:grid-cols-12">
        <div className="xl:col-span-6">
          <LiveSkyDial sky={sky} bodies={bodies}>
            <div>
              <Countdown to={sky.resetAt} className="orrery-figure block text-[52px] leading-none text-fg" />
              <p className="mt-2 text-[12.5px] text-fg-subtle">until the daily reset</p>
              <p className="mt-4 text-[13px] text-fg-muted">
                {sky.ready.length > 0 ? <span className="text-ok">{sky.ready.length} ready</span> : "nothing waiting"}
                {soon.length > 1 ? ` · ${soon.length - 1} coming today` : ""}
              </p>
            </div>
          </LiveSkyDial>
        </div>
        <div className="xl:col-span-6">
          <Pane title="In motion" meta="counted from each character's last save">
            {sky.ready.length > 0 ? (
              <div className="mb-3">
                <p className="mb-1 text-[12px] text-ok">Ready now</p>
                {sky.ready.map((e, i) => (
                  <EventRow key={`r-${i}`} e={e} ready />
                ))}
              </div>
            ) : null}
            <p className="mb-1 text-[12px] text-fg-subtle">Coming up</p>
            {soon.length === 0 ? <Quiet>Nothing before the reset.</Quiet> : soon.map((e, i) => <EventRow key={`u-${i}`} e={e} ready={false} />)}
            {later > 0 ? (
              <p className="mt-2 text-[12px] text-fg-subtle">
                {later} more after the reset, the furthest <Away at={sky.upcoming[sky.upcoming.length - 1].at} /> away.
              </p>
            ) : null}
          </Pane>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="orrery-title text-[24px] text-fg">Characters</h2>
          <Link href="/orrery/characters" className="text-[13px] text-accent hover:underline">
            Roster
          </Link>
        </div>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {rows.map((r) => {
            const color = classColor(r.className) ?? "var(--fg-muted)";
            const known = r.lastSeen != null;
            const left = r.dailies ? Math.max(0, r.dailies.total - r.dailies.done) : null;
            return (
              <li key={r.id}>
                <Link href={page(r.id)} className="orrery-glass flex items-center gap-3 overflow-hidden px-4 py-3" style={{ ["--hero" as string]: color }}>
                  <span
                    className="pointer-events-none absolute -left-10 -top-10 h-28 w-28 rounded-full opacity-40"
                    style={{ background: `radial-gradient(circle, ${color}, transparent 70%)` }}
                    aria-hidden
                  />
                  <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ boxShadow: `inset 0 0 0 1px ${color}` }}>
                    <GameIcon name={r.className} icon={classIcon(r.className)} size={28} bare />
                  </span>
                  <span className="relative min-w-0 flex-1">
                    <span className={`font-display block truncate text-[19px] leading-tight ${known ? "text-fg" : "text-fg-muted"}`}>{r.name}</span>
                    <span className="block truncate text-[12px] text-fg-muted">
                      <span style={{ color }}>{r.className}</span> · {r.race}
                    </span>
                    <span className="block truncate text-[12px] text-fg-subtle">
                      {!known
                        ? "not saved yet"
                        : [
                            r.research && r.research.finished > 0 ? `${r.research.finished} research done` : null,
                            r.research && r.research.idle > 0 ? `${r.research.idle} idle` : null,
                            left != null && left > 0 ? `${left} dailies left` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ") || (
                            <>
                              saved <Ago at={r.lastSeen} />
                            </>
                          )}
                    </span>
                  </span>
                  <span className="relative shrink-0 text-right">
                    <span className="orrery-figure block text-[22px] leading-none text-fg">{r.level >= 50 ? formatNumber(r.championPoints) : r.level}</span>
                    <span className="text-[11px] text-fg-subtle">{r.level >= 50 ? "CP" : "level"}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        <Pane title="Treasury" action={{ href: "/orrery/inventory?view=currency", label: "Per character" }}>
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            <Figure label={`gold, ${formatNumber(money.bankGold)} in the bank`} value={formatNumber(money.gold)} tone="text-gold" />
            {money.currencies.slice(0, 5).map((cur) => (
              <Figure key={cur.key} label={cur.label} value={formatNumber(cur.value)} size={22} />
            ))}
          </div>
        </Pane>

        {col ? (
          <Pane title="Collections" action={{ href: "/orrery/collections", label: "Open" }}>
            <div className="flex items-center gap-5">
              <Ring parts={[{ value: col.pieces.collected, color: "var(--accent)", title: "Set pieces" }]} total={col.pieces.total} size={88} stroke={7} label="Set pieces collected">
                <span className="orrery-figure text-[18px] text-fg">{col.pieces.total > 0 ? `${Math.round((100 * col.pieces.collected) / col.pieces.total)}%` : "—"}</span>
              </Ring>
              <dl className="min-w-0 flex-1 space-y-2 text-[13px]">
                <div>
                  <dt className="text-fg-subtle">Set pieces</dt>
                  <dd className="text-fg">
                    {formatNumber(col.pieces.collected)} <span className="text-fg-subtle">/ {formatNumber(col.pieces.total)}</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-fg-subtle">Outfit styles</dt>
                  <dd className="text-fg">
                    {formatNumber(col.styles.unlocked)} <span className="text-fg-subtle">/ {formatNumber(col.styles.total)}</span>
                  </dd>
                </div>
                {col.mythics.length > 0 ? (
                  <div>
                    <dt className="text-fg-subtle">Mythics</dt>
                    <dd className="text-fg">
                      {col.mythics.filter((m) => m.collected).length} <span className="text-fg-subtle">/ {col.mythics.length}</span>
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>
            {col.closest.length > 0 ? (
              <p className="mt-3 text-[12px] text-fg-subtle">
                Closest: {col.closest.map((s) => `${s.name} (${s.total - s.collected} left)`).join(", ")}
              </p>
            ) : null}
          </Pane>
        ) : null}

        {ach.length > 0 ? (
          <Pane title="Achievements" action={{ href: "/orrery/achievements", label: "Open" }}>
            <ul className="space-y-2.5">
              {ach.map((t) => (
                <li key={t.label}>
                  <div className="mb-1 flex justify-between gap-3 text-[13px]">
                    <span className="text-fg">{t.label}</span>
                    <span className="tabular-nums text-fg-muted">{t.total > 0 ? `${t.done} / ${t.total}` : "—"}</span>
                  </div>
                  <Meter value={t.done} max={t.total} />
                </li>
              ))}
            </ul>
          </Pane>
        ) : null}

        <Pane title="Targets" meta={plans.length > 0 ? "met / set" : undefined} action={{ href: "/orrery/planner", label: "Planner" }}>
          {plans.length === 0 ? (
            <Quiet>No targets yet. Set some in the Planner and each character&apos;s progress shows here.</Quiet>
          ) : (
            <ul className="space-y-2.5">
              {plans.slice(0, 6).map((p) => (
                <li key={p.id}>
                  <Link href={page(p.id, "/skills")} className="block">
                    <div className="mb-1 flex justify-between gap-3 text-[13px]">
                      <span className="truncate text-fg">{p.name}</span>
                      <span className="shrink-0 tabular-nums text-fg-muted">
                        {p.all.done} / {p.all.total}
                      </span>
                    </div>
                    <Meter value={p.all.done} max={p.all.total} color="var(--rank-mandatory)" />
                  </Link>
                </li>
              ))}
              {plans.length > 6 ? <li className="text-[12px] text-fg-subtle">and {plans.length - 6} more</li> : null}
            </ul>
          )}
        </Pane>
      </section>
      <p className="text-center text-[12px] text-fg-subtle">
        {characters.length} characters, {formatNumber(Math.round(totalCp))} Champion Points on average · everything as of each character&apos;s last save
      </p>
    </div>
  );
}
