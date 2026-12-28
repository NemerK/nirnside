import Link from "next/link";
import { PartChip } from "@/components/aether/shell";
import { CheckBox } from "@/components/check-box";
import { Countdown } from "@/components/countdown";
import { Meter, Ring } from "@/components/gauges";
import { Until } from "@/components/live-time";
import { PARTY_NAV, navItemVisible } from "@/components/party/areas";
import { Crest } from "@/components/party/character-switcher";
import { dayWords } from "@/components/raids/words";
import { catalogCount } from "@/lib/db/catalog-queries";
import { gameRules, resetClock } from "@/lib/db/game-knowledge";
import { formatNumber } from "@/lib/format";
import { readAccountCompanions } from "@/lib/game/companions";
import { currentUnix, nextEsoResetAt } from "@/lib/game/daily-reset";
import { readSky, type OrreryEvent } from "@/lib/orrery/events";
import { motionCharacters, roster } from "@/lib/party/data";
import { account, achievementsSummary, collectionsSummary, planProgress, rosterRows, treasury } from "@/lib/party/overview";
import { raidCalendarData } from "@/lib/party/raids";
import { shellFrame } from "@/lib/party/shell";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

const page = (id: string) => `/aether/c/${encodeURIComponent(id)}`;
const NAV = new Map(PARTY_NAV.flatMap((g) => g.items).map((i) => [i.id, i] as const));
/** Where each part's tile stands on the map (aether.css `.aether-tiles`). */
const AREA: Record<string, string> = {
  characters: "ros",
  dailies: "dai",
  inventory: "inv",
  collections: "col",
  planner: "pla",
  knowledge: "kno",
  encyclopedia: "lib",
  achievements: "ach",
  raids: "rai",
  companions: "com",
  "skill-points": "ski",
  builds: "bui",
  setup: "set",
};

/** A part's tile: its sign and name, then one live glance at it. The whole tile opens the part. */
function Tile({ id, off, className = "", children }: { id: string; off: Set<string>; className?: string; children?: React.ReactNode }) {
  const item = NAV.get(id);
  if (!item || !navItemVisible(item, off)) return null;
  const href = `/aether${item.href.slice("/party".length)}`;
  return (
    <Link href={href} data-place={href} className={`aether-tile aether-app-${id} ${className}`} style={{ gridArea: AREA[id] }}>
      <span className="aether-tile-head">
        <PartChip id={id} icon={item.icon} />
        {item.label}
      </span>
      {children}
    </Link>
  );
}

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
    <Link href={e.href} className="aether-row" data-step>
      {body}
    </Link>
  ) : (
    <div className="aether-row">{body}</div>
  );
}

/**
 * The map: every part of Nirnside as a tile, seen from above, each with
 * one live glance at where it stands. A tile is dived into to open its
 * part, and the part shrinks back into it. Drawn by the server and kept
 * under every card by the frame (shell.tsx), so coming back out is at once.
 * Everything is as of each character's last save; what counts time counts
 * it live.
 */
export function AetherMap() {
  const a = account();
  const characters = roster();
  if (!a || characters.length === 0) {
    return (
      <div className="aether-tile mx-auto mt-[12vh] max-w-xl !cursor-default !p-8">
        <h1 className="aether-title text-[28px] leading-tight text-fg">Nothing here yet</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-fg-muted">
          {a ? "Log a character out in game with the Nirnside Snapshot addon on, and it appears here." : "Nirnside hasn't read your account yet. Settings finds your ESO folder and installs the addons."}
        </p>
        <Link href="/aether/setup" className="mt-6 inline-flex min-h-[40px] items-center self-start rounded-[12px] bg-accent px-5 text-[15px] font-semibold text-accent-fg hover:brightness-110">
          Open Settings
        </Link>
      </div>
    );
  }

  const now = currentUnix();
  const clock = resetClock(a.region === "NA" ? "NA" : "EU");
  const resetAt = nextEsoResetAt(now, clock);
  const frame = safe(() => shellFrame(), null);
  const off = new Set(frame?.disabled ?? []);
  const members = frame?.members ?? [];
  const sky = safe(() => readSky(motionCharacters(), now, clock, page), null);
  const rows = safe(() => rosterRows(a), []);
  const money = safe(() => treasury(a, characters), null);
  const col = safe(() => collectionsSummary(a), null);
  const ach = safe(() => achievementsSummary(), []);
  const plans = safe(() => planProgress(), []).filter((p) => p.all.total > 0);
  const companions = safe(() => readAccountCompanions(a.companions ?? [], gameRules().companionMaxLevel), []);
  const calendar = safe(() => raidCalendarData(), null);
  const sets = safe(() => catalogCount("set"), 0);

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
  const waiting = ready.length + (idle > 0 ? 1 : 0) + (dailiesLeft > 0 ? 1 : 0);
  const pct = (done: number, total: number) => (total > 0 ? Math.floor((done / total) * 100) : 0);
  const moments = [...ready.slice(0, 4), ...soon.slice(0, Math.max(0, 5 - Math.min(4, ready.length)))];

  return (
    <div className="aether-tiles">
      <h1 className="sr-only">{a.displayName || "Your account"}: the map</h1>

      <section className="aether-tile aether-app-home" style={{ gridArea: "now" }} aria-label="Waiting for you">
        <p className="aether-tile-head">
          <PartChip id="home" icon="home" />
          {waiting === 0 ? "All clear" : "Waiting for you"}
        </p>
        {waiting === 0 && soon.length === 0 ? (
          <p className="aether-tile-note mt-auto">Every research slot is busy and today&rsquo;s tracked dailies are done.</p>
        ) : (
          <div className="mt-1 min-h-0 flex-1 overflow-hidden">
            {idle > 0 ? (
              <Link href="/aether/knowledge" className="aether-row" data-step>
                <span className="text-fg">Research slots with nothing in them</span>
                <span className="text-[13px] text-fg-muted">{idle}</span>
              </Link>
            ) : null}
            {dailiesLeft > 0 ? (
              <Link href="/aether/dailies" className="aether-row" data-step>
                <span className="text-fg">Tracked dailies left today</span>
                <span className="text-[13px] text-fg-muted">{dailiesLeft}</span>
              </Link>
            ) : null}
            {moments.map((e, i) => (
              <Moment key={i} e={e} />
            ))}
          </div>
        )}
        {ready.length > 0 ? <p className="aether-tile-note">{ready.length} ready across the roster</p> : null}
      </section>

      {NAV.has("characters") ? (
        <section className="aether-tile aether-app-characters" data-place="/aether/characters" style={{ gridArea: AREA.characters }} aria-label="Roster">
          <Link href="/aether/characters" className="aether-tile-head" data-step>
            <PartChip id="characters" icon="users" />
            Roster
            <span className="ml-auto text-[13px] font-normal text-fg-subtle">all {members.length}</span>
          </Link>
          <ul className="aether-crests">
            {members.map((m) => (
              <li key={m.id}>
                <Link href={page(m.id)} title={`${m.name}: ${m.level >= 50 ? `CP ${formatNumber(m.championPoints)}` : `level ${m.level}`}`} data-step>
                  <Crest m={m} size={38} />
                  <span>{m.name.split(/[\s-]/)[0]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Tile id="dailies" off={off}>
        <span className="mt-auto flex items-end justify-between gap-6">
          <span className="min-w-0">
            <span className="aether-figure flex items-center gap-2.5">
              {dailiesKnown ? dailiesLeft : "–"}
              {dailiesKnown && dailiesLeft === 0 ? <CheckBox state="done" title="All tracked dailies done" /> : null}
            </span>
            <span className="aether-tile-note">{!dailiesKnown ? "no save since the reset" : dailiesLeft === 0 ? "all tracked dailies done" : "left today"}</span>
          </span>
          <span className="text-right">
            <span className="aether-figure small block">
              <Countdown to={resetAt} />
            </span>
            <span className="aether-tile-note">until the reset</span>
          </span>
        </span>
      </Tile>

      <Tile id="inventory" off={off}>
        <span className="aether-figure small mt-auto text-gold">{money ? formatNumber(money.gold) : "–"}</span>
        <span className="aether-tile-note">gold{money && money.bankGold > 0 ? `, ${formatNumber(money.bankGold)} banked` : ""}</span>
      </Tile>

      <Tile id="collections" off={off}>
        <span className="mt-auto flex items-center gap-3">
          <Ring parts={[{ value: col?.pieces.collected ?? 0, color: "var(--accent)" }]} total={col?.pieces.total || 1} size={62} stroke={7} label="Set pieces collected">
            <span className="aether-title text-[13px] text-fg">{pct(col?.pieces.collected ?? 0, col?.pieces.total ?? 0)}%</span>
          </Ring>
          <span className="aether-tile-note min-w-0">{col && col.pieces.total > 0 ? `${formatNumber(col.pieces.collected)} of ${formatNumber(col.pieces.total)} set pieces` : "no set collection read yet"}</span>
        </span>
      </Tile>

      <Tile id="planner" off={off}>
        {plans.length === 0 ? (
          <span className="aether-tile-note mt-auto">No plans set. The Planner is where a character gets targets.</span>
        ) : (
          <>
            <span className="mt-auto flex items-baseline gap-2.5">
              <span className="aether-figure">{plansMet}</span>
              <span className="aether-tile-note">
                of {plans.length} {plans.length === 1 ? "plan" : "plans"} met · {stepsDone} of {steps} steps
              </span>
            </span>
            <span className="mt-3 block">
              <Meter value={stepsDone} max={steps} color="var(--ok)" label="Steps reached" className="h-2" />
            </span>
          </>
        )}
      </Tile>

      <Tile id="knowledge" off={off}>
        <span className="aether-figure mt-auto flex items-center gap-2.5">
          {idle}
          {idle === 0 ? <CheckBox state="done" title="Every research slot busy" /> : null}
        </span>
        <span className="aether-tile-note">{idle === 0 ? "every research slot busy" : idle === 1 ? "research slot idle" : "research slots idle"}</span>
      </Tile>

      <Tile id="encyclopedia" off={off}>
        <span className="aether-figure small mt-auto">{sets > 0 ? formatNumber(sets) : "–"}</span>
        <span className="aether-tile-note">sets, with every skill, script and house of the live game</span>
      </Tile>

      <Tile id="achievements" off={off}>
        <span className="mt-auto flex items-center gap-3">
          <Ring parts={[{ value: achDone, color: "var(--ok)" }]} total={Math.max(achTotal, 1)} size={62} stroke={7} label="Tracked achievements done">
            <span className="aether-title text-[13px] text-fg">{pct(achDone, achTotal)}%</span>
          </Ring>
          <span className="aether-tile-note min-w-0">{achTotal > 0 ? `${achDone} of ${achTotal} tracked done` : "nothing tracked yet"}</span>
        </span>
      </Tile>

      <Tile id="raids" off={off}>
        {nextRun ? (
          <>
            <span className="aether-tile-next mt-auto">{nextRun.raid.title}</span>
            <span className="aether-tile-note">
              {dayWords(nextRun.next!)} at {nextRun.raid.time}
            </span>
          </>
        ) : (
          <span className="aether-tile-note mt-auto">Nothing planned. Add a raid or a dungeon run.</span>
        )}
      </Tile>

      <Tile id="companions" off={off} className="slim">
        <span className="aether-tile-note">
          {companions.length} unlocked{companions.length > 0 ? `, ${companions.filter((c) => c.maxed).length} at their highest` : ""}
        </span>
      </Tile>
      <Tile id="skill-points" off={off} className="slim">
        <span className="aether-tile-note">Skyshards, quests and dungeons</span>
      </Tile>
      <Tile id="builds" off={off} className="slim">
        <span className="aether-tile-note">Gear, as planned</span>
      </Tile>
      <Tile id="setup" off={off} className="slim">
        <span className="aether-tile-note">Looks, the game, updates</span>
      </Tile>
    </div>
  );
}
