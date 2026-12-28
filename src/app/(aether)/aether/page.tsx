import Link from "next/link";
import { AppTile } from "@/components/aether/shell";
import { CheckBox } from "@/components/check-box";
import { Countdown } from "@/components/countdown";
import { Meter, Ring } from "@/components/gauges";
import { Ago, Until } from "@/components/live-time";
import { PARTY_NAV, type PartyIcon } from "@/components/party/areas";
import { Crest } from "@/components/party/character-switcher";
import { ReadyMark } from "@/components/raids/ready";
import { dayWords } from "@/components/raids/words";
import { gameRules, resetClock } from "@/lib/db/game-knowledge";
import { formatNumber } from "@/lib/format";
import { readAccountCompanions } from "@/lib/game/companions";
import { currentUnix, nextEsoResetAt } from "@/lib/game/daily-reset";
import { dayDistance } from "@/lib/game/raids";
import { readSky, type OrreryEvent } from "@/lib/orrery/events";
import { motionCharacters, roster } from "@/lib/party/data";
import { account, achievementsSummary, collectionsSummary, planProgress, rosterRows, treasury } from "@/lib/party/overview";
import { raidCalendarData } from "@/lib/party/raids";
import { shellFrame } from "@/lib/party/shell";

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

const page = (id: string) => `/aether/c/${encodeURIComponent(id)}`;
const APPS = new Map(PARTY_NAV.flatMap((g) => g.items).map((i) => [i.id, i.icon] as const));

/** A widget's heading: its app's own icon, small, and what it is. */
function Head({ app, children }: { app: string; children: React.ReactNode }) {
  const icon: PartyIcon = APPS.get(app) ?? "home";
  return (
    <p className="aether-widget-head">
      <AppTile id={app} icon={icon} />
      {children}
    </p>
  );
}

/** One thing that is ready or on its way: who, what and when, as a link to that character. */
function Moment({ e }: { e: OrreryEvent }) {
  const body = (
    <>
      <span className="min-w-0 truncate">
        <span className="text-fg">{e.label}</span>
        {e.characterName ? <span className="text-fg-subtle"> · {e.characterName}</span> : null}
      </span>
      <Until at={e.at} className="shrink-0 text-[13px] text-fg-muted" />
    </>
  );
  return e.href ? (
    <Link href={e.href} className="aether-row">
      {body}
    </Link>
  ) : (
    <div className="aether-row">{body}</div>
  );
}

/**
 * The desktop: the whole account as widgets on the wallpaper. Each is one
 * live glance at one part and opens that part's window. Everything is as
 * of each character's last save, and what counts time counts it live.
 */
export default function AetherDesktop() {
  const a = account();
  const characters = roster();
  if (!a || characters.length === 0) {
    return (
      <div className="aether-widget mx-auto mt-16 max-w-xl !p-8">
        <h1 className="aether-title text-[26px] leading-tight text-fg">Nothing here yet</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-fg-muted">
          {a ? "Log a character out in game with the Nirnside Snapshot addon on, and it appears here." : "Nirnside hasn't read your account yet. Settings finds your ESO folder and installs the addons."}
        </p>
        <Link href="/aether/setup" className="mt-6 inline-flex min-h-[40px] items-center self-start rounded-[11px] bg-accent px-5 text-[15px] font-semibold text-accent-fg hover:brightness-110">
          Open Settings
        </Link>
      </div>
    );
  }

  const now = currentUnix();
  const clock = resetClock(a.region === "NA" ? "NA" : "EU");
  const resetAt = nextEsoResetAt(now, clock);
  const sky = safe(() => readSky(motionCharacters(), now, clock, page), null);
  const rows = safe(() => rosterRows(a), []);
  const money = safe(() => treasury(a, characters), null);
  const col = safe(() => collectionsSummary(a), null);
  const ach = safe(() => achievementsSummary(), []);
  const plans = safe(() => planProgress(), []).filter((p) => p.all.total > 0);
  const companions = safe(() => readAccountCompanions(a.companions ?? [], gameRules().companionMaxLevel), []);
  const calendar = safe(() => raidCalendarData(), null);
  const members = safe(() => shellFrame().members, []);

  const idle = rows.reduce((n, r) => n + (r.research?.idle ?? 0), 0);
  const dailiesLeft = rows.reduce((n, r) => n + (r.dailies ? Math.max(0, r.dailies.total - r.dailies.done) : 0), 0);
  const dailiesKnown = rows.some((r) => r.dailies != null);
  const ready = sky?.ready ?? [];
  const soon = sky?.upcoming ?? [];
  const nextRun = (calendar?.raids ?? [])
    .filter((r) => r.next != null)
    .sort((x, y) => x.next!.localeCompare(y.next!) || x.raid.time.localeCompare(y.raid.time))[0];
  const achDone = ach.reduce((n, t) => n + t.done, 0);
  const achTotal = ach.reduce((n, t) => n + t.total, 0);
  const steps = plans.reduce((n, p) => n + p.all.total, 0);
  const stepsDone = plans.reduce((n, p) => n + Math.min(p.all.done, p.all.total), 0);
  const plansMet = plans.filter((p) => p.all.done >= p.all.total).length;
  const topCp = Math.max(0, ...characters.map((c) => c.championPoints));
  const waiting = ready.length + (idle > 0 ? 1 : 0) + (dailiesLeft > 0 ? 1 : 0);
  const shown = members.slice(0, 8);
  const pct = (done: number, total: number) => (total > 0 ? Math.floor((done / total) * 100) : 0);

  return (
    <>
      <h1 className="sr-only">{a.displayName || "Your account"}: the desktop</h1>
      <div className="aether-widgets">
        <section className="aether-widget w2 h2" aria-label="Waiting for you">
          <Head app="home">Waiting for you</Head>
          {waiting === 0 ? (
            <div className="my-auto">
              <p className="aether-figure">All clear</p>
              <p className="mt-2 text-[14px] text-fg-muted">Every research slot is busy and today&rsquo;s tracked dailies are done.</p>
            </div>
          ) : (
            <div className="mt-2 min-h-0 flex-1 overflow-hidden">
              {ready.slice(0, idle > 0 || dailiesLeft > 0 ? 4 : 6).map((e, i) => (
                <Moment key={i} e={e} />
              ))}
              {idle > 0 ? (
                <Link href="/aether/knowledge" className="aether-row">
                  <span className="text-fg">Research slots with nothing in them</span>
                  <span className="text-[13px] text-fg-muted">{idle}</span>
                </Link>
              ) : null}
              {dailiesLeft > 0 ? (
                <Link href="/aether/dailies" className="aether-row">
                  <span className="text-fg">Tracked dailies left today</span>
                  <span className="text-[13px] text-fg-muted">{dailiesLeft}</span>
                </Link>
              ) : null}
            </div>
          )}
          {ready.length > 0 ? <p className="text-[12.5px] text-fg-subtle">{ready.length} ready across the roster</p> : null}
        </section>

        <Link href="/aether/dailies" className="aether-widget" aria-label="Daily reset">
          <Head app="dailies">Daily reset</Head>
          <p className="aether-figure small mt-auto">
            <Countdown to={resetAt} />
          </p>
          <p className="mt-1 text-[13px] text-fg-muted">
            until it resets · saved <Ago at={a.lastSnapshot} />
          </p>
        </Link>

        <Link href="/aether/dailies" className="aether-widget" aria-label="Dailies">
          <Head app="dailies">Dailies</Head>
          {!dailiesKnown ? (
            <p className="mt-auto text-[14px] text-fg-muted">No save since the reset, so today&rsquo;s are not known yet.</p>
          ) : (
            <>
              <p className="aether-figure mt-auto flex items-center gap-2.5">
                {dailiesLeft}
                {dailiesLeft === 0 ? <CheckBox state="done" title="All tracked dailies done" /> : null}
              </p>
              <p className="mt-1 text-[13px] text-fg-muted">{dailiesLeft === 0 ? "all tracked dailies done" : "left today"}</p>
            </>
          )}
        </Link>

        <section className="aether-widget w2 h2" aria-label="Roster">
          <div className="flex items-center justify-between gap-3">
            <Head app="characters">Roster</Head>
            <Link href="/aether/characters" className="text-[12.5px] text-fg-subtle hover:text-fg">
              All {characters.length}
            </Link>
          </div>
          <ul className="mt-3 grid min-h-0 flex-1 grid-cols-2 content-start gap-x-3 gap-y-1 overflow-hidden">
            {shown.map((m) => (
              <li key={m.id} className="min-w-0">
                <Link href={page(m.id)} className="aether-row !mx-0 !justify-start !gap-2.5 !px-1.5">
                  <Crest m={m} size={30} />
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium leading-tight text-fg">{m.name}</span>
                    <span className="block text-[12px] leading-tight text-fg-subtle">{m.level >= 50 ? `CP ${formatNumber(m.championPoints)}` : `Level ${m.level}`}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {members.length > shown.length ? <p className="text-[12.5px] text-fg-subtle">and {members.length - shown.length} more</p> : null}
        </section>

        <section className="aether-widget w2" aria-label="Coming up">
          <Head app="raids">Coming up</Head>
          <div className="mt-1.5 min-h-0 flex-1 overflow-hidden">
            {nextRun ? (
              <Link href="/aether/raids" className="aether-row">
                <span className="min-w-0 truncate">
                  <span className="text-fg">{nextRun.raid.title}</span>
                  <span className="text-fg-subtle">
                    {" "}
                    · {dayWords(nextRun.next!)} at {nextRun.raid.time}
                  </span>
                </span>
                {nextRun.state === "empty" ? <span className="shrink-0 text-[13px] text-fg-muted">{dayDistance(nextRun.next!, calendar!.today)}</span> : <ReadyMark state={nextRun.state} className="shrink-0 text-[13px]" />}
              </Link>
            ) : null}
            {soon.slice(0, nextRun ? 2 : 3).map((e, i) => (
              <Moment key={i} e={e} />
            ))}
            {!nextRun && soon.length === 0 ? <p className="mt-2 text-[14px] text-fg-muted">Nothing is on a timer.</p> : null}
          </div>
        </section>

        <Link href="/aether/knowledge" className="aether-widget" aria-label="Research">
          <Head app="knowledge">Research</Head>
          <p className="aether-figure mt-auto flex items-center gap-2.5">
            {idle}
            {idle === 0 ? <CheckBox state="done" title="Every research slot busy" /> : null}
          </p>
          <p className="mt-1 text-[13px] text-fg-muted">{idle === 0 ? "every slot busy" : idle === 1 ? "slot idle" : "slots idle"}</p>
        </Link>

        <Link href="/aether/inventory" className="aether-widget" aria-label="Gold">
          <Head app="inventory">Gold</Head>
          <p className="aether-figure small mt-auto text-gold">{money ? formatNumber(money.gold) : "–"}</p>
          <p className="mt-1 text-[13px] text-fg-muted">on the account{money && money.bankGold > 0 ? `, ${formatNumber(money.bankGold)} banked` : ""}</p>
        </Link>

        <Link href="/aether/planner" className="aether-widget w2" aria-label="Plan">
          <Head app="planner">Plan</Head>
          {plans.length === 0 ? (
            <p className="mt-auto text-[14px] text-fg-muted">No plans set. The Planner is where a character gets targets.</p>
          ) : (
            <>
              <p className="mt-auto flex items-baseline gap-2.5">
                <span className="aether-figure">{plansMet}</span>
                <span className="text-[14px] text-fg-muted">
                  of {plans.length} {plans.length === 1 ? "plan" : "plans"} met · {stepsDone} of {steps} steps
                </span>
              </p>
              <div className="mt-3">
                <Meter value={stepsDone} max={steps} color="var(--ok)" label="Steps reached" className="h-2" />
              </div>
            </>
          )}
        </Link>

        <Link href="/aether/collections" className="aether-widget !flex-row items-center gap-4" aria-label="Collections">
          <Ring parts={[{ value: col?.pieces.collected ?? 0, color: "var(--accent)" }]} total={col?.pieces.total ?? 1} size={76} stroke={8} label="Set pieces collected">
            <span className="aether-title text-[15px] text-fg">{pct(col?.pieces.collected ?? 0, col?.pieces.total ?? 0)}%</span>
          </Ring>
          <span className="min-w-0">
            <Head app="collections">Sets</Head>
            <span className="mt-1.5 block text-[13px] leading-snug text-fg-muted">
              {col && col.pieces.total > 0 ? `${formatNumber(col.pieces.collected)} of ${formatNumber(col.pieces.total)} pieces` : "No set collection read yet"}
            </span>
          </span>
        </Link>

        <Link href="/aether/achievements" className="aether-widget !flex-row items-center gap-4" aria-label="Achievements">
          <Ring parts={[{ value: achDone, color: "var(--ok)" }]} total={Math.max(achTotal, 1)} size={76} stroke={8} label="Tracked achievements done">
            <span className="aether-title text-[15px] text-fg">{pct(achDone, achTotal)}%</span>
          </Ring>
          <span className="min-w-0">
            <Head app="achievements">Tracked</Head>
            <span className="mt-1.5 block text-[13px] leading-snug text-fg-muted">{achTotal > 0 ? `${achDone} of ${achTotal} done` : "Nothing tracked yet"}</span>
          </span>
        </Link>

        <Link href="/aether/companions" className="aether-widget" aria-label="Companions">
          <Head app="companions">Companions</Head>
          <p className="aether-figure mt-auto">{companions.length}</p>
          <p className="mt-1 text-[13px] text-fg-muted">
            unlocked{companions.length > 0 ? `, ${companions.filter((c) => c.maxed).length} at their highest level` : ""}
          </p>
        </Link>

        <Link href="/aether/characters" className="aether-widget" aria-label="Champion Points">
          <Head app="characters">Champion Points</Head>
          <p className="aether-figure small mt-auto">{formatNumber(topCp)}</p>
          <p className="mt-1 text-[13px] text-fg-muted">
            {a.region}
            {a.esoPlus ? " · ESO Plus" : ""}
          </p>
        </Link>
      </div>
    </>
  );
}
