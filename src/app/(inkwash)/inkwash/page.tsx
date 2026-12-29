import Link from "next/link";
import {
  Backpack,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  Diamond,
  Handshake,
  Layers,
  House,
  Library,
  ListChecks,
  Settings,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
  Images,
} from "lucide-react";
import { Scene } from "@/components/art/scenes";
import { sceneFor } from "@/components/art/area";
import { CheckBox } from "@/components/check-box";
import { Until } from "@/components/live-time";
import { PARTY_NAV, navItemVisible, type PartyIcon } from "@/components/party/areas";
import { ReadyMark } from "@/components/raids/ready";
import { dayWords } from "@/components/raids/words";
import { resetClock, gameRules } from "@/lib/db/game-knowledge";
import { formatNumber } from "@/lib/format";
import { readAccountCompanions } from "@/lib/game/companions";
import { currentUnix } from "@/lib/game/daily-reset";
import { dayDistance } from "@/lib/game/raids";
import { toInkwashHref } from "@/lib/inkwash/links";
import { readSky, type OrreryEvent } from "@/lib/orrery/events";
import { motionCharacters, roster } from "@/lib/party/data";
import { account, achievementsSummary, collectionsSummary, planProgress, rosterRows, treasury } from "@/lib/party/overview";
import { raidCalendarData } from "@/lib/party/raids";
import { shellFrame } from "@/lib/party/shell";

export const dynamic = "force-dynamic";

const ICONS: Record<PartyIcon, LucideIcon> = {
  home: House,
  bag: Backpack,
  layers: Layers,
  trophy: Trophy,
  calendar: CalendarCheck,
  users: Users,
  book: BookOpen,
  library: Library,
  companion: Handshake,
  shard: Diamond,
  raid: CalendarClock,
  image: Images,
  list: ListChecks,
  swords: Swords,
  settings: Settings,
};

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

const page = (id: string) => `/inkwash/c/${encodeURIComponent(id)}`;

/** One thing that is ready or on its way: who, what, and when, as a link to that character. */
function Moment({ e }: { e: OrreryEvent }) {
  const body = (
    <>
      <span className="min-w-0">
        <span className="text-fg">{e.label}</span>
        {e.characterName ? <span className="text-fg-subtle"> · {e.characterName}</span> : null}
      </span>
      <Until at={e.at} className="shrink-0 text-[14px] text-fg-muted" />
    </>
  );
  const row = "flex min-h-[40px] items-center justify-between gap-4 rounded-[10px] px-3 py-1.5 text-[15px]";
  return e.href ? (
    <Link href={e.href} className={`${row} hover:bg-surface-2`}>
      {body}
    </Link>
  ) : (
    <div className={row}>{body}</div>
  );
}

function Panel({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="inkwash-panel p-2">
      <header className="flex items-baseline justify-between gap-4 px-3 pb-1.5 pt-2">
        <h2 className="inkwash-title text-[17px] text-fg">{title}</h2>
        {note ? <p className="text-[13px] text-fg-subtle">{note}</p> : null}
      </header>
      {children}
    </section>
  );
}

/**
 * The first page: the whole account at a glance. What waits for you and what
 * is coming, then every part of Nirnside as a plate with its scene and one
 * line of where it stands, a click away.
 */
export default function InkwashHome() {
  const a = account();
  const characters = roster();
  if (!a || characters.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-16">
        <h1 className="inkwash-title text-[30px] leading-tight text-fg">Nothing here yet</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-fg-muted">
          {a ? "Log a character out in game with the Nirnside Snapshot addon on, and it appears here." : "Nirnside hasn't read your account yet. Setup finds your ESO folder and installs the addons."}
        </p>
        <Link href="/inkwash/setup" className="mt-6 inline-flex min-h-[42px] items-center rounded-[10px] bg-accent px-5 text-[15px] font-[560] text-accent-fg hover:brightness-110">
          Open Settings
        </Link>
      </div>
    );
  }

  const now = currentUnix();
  const clock = resetClock(a.region === "NA" ? "NA" : "EU");
  const sky = safe(() => readSky(motionCharacters(), now, clock, page), null);
  const rows = safe(() => rosterRows(a), []);
  const money = safe(() => treasury(a, characters), null);
  const col = safe(() => collectionsSummary(a), null);
  const ach = safe(() => achievementsSummary(), []);
  const plans = safe(() => planProgress(), []).filter((p) => p.all.total > 0);
  const companions = safe(() => readAccountCompanions(a.companions ?? [], gameRules().companionMaxLevel), []);
  const calendar = safe(() => raidCalendarData(), null);
  const off = new Set(safe(() => shellFrame().disabled, []));

  const idle = rows.reduce((n, r) => n + (r.research?.idle ?? 0), 0);
  const dailiesLeft = rows.reduce((n, r) => n + (r.dailies ? Math.max(0, r.dailies.total - r.dailies.done) : 0), 0);
  const dailiesKnown = rows.some((r) => r.dailies != null);
  const ready = sky?.ready ?? [];
  const soon = (sky?.upcoming ?? []).slice(0, 5);
  const nextRun = (calendar?.raids ?? [])
    .filter((r) => r.next != null)
    .sort((x, y) => x.next!.localeCompare(y.next!) || x.raid.time.localeCompare(y.raid.time))[0];
  const achDone = ach.reduce((n, t) => n + t.done, 0);
  const achTotal = ach.reduce((n, t) => n + t.total, 0);
  const plansMet = plans.filter((p) => p.all.done >= p.all.total).length;
  const topCp = Math.max(0, ...characters.map((c) => c.championPoints));

  /** Where each part stands, in one line; null where there is nothing short and true to say. */
  const standing: Record<string, string | null> = {
    inventory: money ? `${formatNumber(money.gold)} gold on the account` : null,
    collections: col && col.pieces.total > 0 ? `${formatNumber(col.pieces.collected)} of ${formatNumber(col.pieces.total)} set pieces` : null,
    achievements: achTotal > 0 ? `${achDone} of ${achTotal} tracked` : null,
    dailies: !dailiesKnown ? "No save since the reset" : dailiesLeft > 0 ? `${dailiesLeft} left today` : "All tracked dailies done",
    companions: companions.length > 0 ? `${companions.length} unlocked, ${companions.filter((c) => c.maxed).length} at their highest level` : null,
    "skill-points": "Skyshards, quests and dungeons",
    characters: `${characters.length} ${characters.length === 1 ? "character" : "characters"}`,
    knowledge: idle > 0 ? `${idle} research ${idle === 1 ? "slot" : "slots"} idle` : "Every research slot busy",
    encyclopedia: "Sets, skills, Champion Points, scribing",
    planner: plans.length > 0 ? `${plansMet} of ${plans.length} plans met` : "No plans set",
    builds: "Gear from what you own or can make",
    raids: nextRun ? `${nextRun.raid.title}, ${dayDistance(nextRun.next!, calendar!.today)}` : "Nothing planned",
    setup: "Addons, save file, what to show",
  };
  const groups = PARTY_NAV.map((g) => ({ label: g.label, items: g.items.filter((i) => i.id !== "home" && navItemVisible(i, off)) })).filter((g) => g.items.length > 0);

  return (
    <div className="space-y-7">
      <header>
        <h1 className="inkwash-title text-[30px] leading-tight text-fg">{a.displayName || "Your account"}</h1>
        <p className="mt-1.5 max-w-[75ch] text-[15px] text-fg-muted">
          {characters.length} {characters.length === 1 ? "character" : "characters"}, {formatNumber(topCp)} Champion Points, {a.region}
          {a.esoPlus ? ", ESO Plus" : ""}. Everything is as of each character&rsquo;s last save.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Waiting for you" note={ready.length > 0 ? `${ready.length} ready` : undefined}>
          {ready.length === 0 && idle === 0 && dailiesLeft === 0 ? (
            <p className="px-3 pb-3 pt-1 text-[15px] text-fg-muted">Nothing waits on you. Every research slot is busy and today&rsquo;s tracked dailies are done.</p>
          ) : (
            <div>
              {ready.slice(0, 6).map((e, i) => (
                <Moment key={i} e={e} />
              ))}
              {ready.length > 6 ? <p className="px-3 py-1.5 text-[14px] text-fg-subtle">and {ready.length - 6} more on the roster</p> : null}
              {idle > 0 ? (
                <Link href="/inkwash/knowledge" className="flex min-h-[40px] items-center justify-between gap-4 rounded-[10px] px-3 py-1.5 text-[15px] hover:bg-surface-2">
                  <span className="text-fg">Research slots with nothing in them</span>
                  <span className="text-[14px] text-fg-muted">{idle}</span>
                </Link>
              ) : null}
              {dailiesLeft > 0 ? (
                <Link href="/inkwash/dailies" className="flex min-h-[40px] items-center justify-between gap-4 rounded-[10px] px-3 py-1.5 text-[15px] hover:bg-surface-2">
                  <span className="text-fg">Tracked dailies left today</span>
                  <span className="text-[14px] text-fg-muted">{dailiesLeft}</span>
                </Link>
              ) : null}
            </div>
          )}
        </Panel>

        <Panel title="Coming up">
          {nextRun ? (
            <Link href="/inkwash/raids" className="flex min-h-[40px] items-center justify-between gap-4 rounded-[10px] px-3 py-1.5 text-[15px] hover:bg-surface-2">
              <span className="min-w-0">
                <span className="text-fg">{nextRun.raid.title}</span>
                <span className="text-fg-subtle">
                  {" "}
                  · {dayWords(nextRun.next!)} at {nextRun.raid.time}
                </span>
              </span>
              {nextRun.state === "empty" ? <span className="shrink-0 text-[14px] text-fg-muted">{dayDistance(nextRun.next!, calendar!.today)}</span> : <ReadyMark state={nextRun.state} className="shrink-0 text-[14px]" />}
            </Link>
          ) : null}
          {soon.map((e, i) => (
            <Moment key={i} e={e} />
          ))}
          {!nextRun && soon.length === 0 ? <p className="px-3 pb-3 pt-1 text-[15px] text-fg-muted">Nothing is on a timer.</p> : null}
        </Panel>
      </div>

      {groups.map((g) => (
        <section key={g.label} aria-label={g.label}>
          <h2 className="mb-2.5 text-[14px] text-fg-subtle">{g.label}</h2>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {g.items.map((i) => {
              const Icon = ICONS[i.icon];
              const href = toInkwashHref(i.href);
              const line = standing[i.id] ?? null;
              const attention = (i.id === "knowledge" && idle > 0) || (i.id === "dailies" && dailiesLeft > 0) || (i.id === "raids" && nextRun?.state === "not-ready");
              return (
                <li key={i.id}>
                  <Link href={href} className="inkwash-panel inkwash-plate flex min-h-[104px] flex-col justify-between p-4">
                    <span className="inkwash-plate-art" aria-hidden>
                      <Scene kind={sceneFor(href)} fit="tall" />
                    </span>
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-[18px] w-[18px] text-fg-muted" aria-hidden />
                      <span className="inkwash-title text-[18px] text-fg">{i.label}</span>
                    </span>
                    <span className="mt-3 flex items-center gap-2 text-[14px] text-fg-muted">
                      {line}
                      {i.id === "raids" && nextRun && nextRun.state !== "empty" ? <CheckBox state={nextRun.state === "ready" ? "done" : nextRun.state === "not-ready" ? "open" : "unknown"} title={nextRun.state === "ready" ? "Ready" : nextRun.state === "not-ready" ? "Not ready" : "Can't tell yet"} /> : null}
                      {attention ? <span className="sr-only">, needs you</span> : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
