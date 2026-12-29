import Link from "next/link";
import { Until } from "@/components/live-time";
import { PARTY_NAV, navItemVisible } from "@/components/party/areas";
import { dayWords } from "@/components/raids/words";
import { galleryTotals } from "@/lib/db/gallery";
import { gameRules, resetClock } from "@/lib/db/game-knowledge";
import { formatNumber } from "@/lib/format";
import { readAccountCompanions } from "@/lib/game/companions";
import { currentUnix, nextEsoResetAt } from "@/lib/game/daily-reset";
import { metroLines } from "@/lib/metro/lines";
import { toMetroHref } from "@/lib/metro/links";
import { layNetwork, SERVICE_WORDS, type MetroLine, type Service } from "@/lib/metro/network";
import { readSky, type OrreryEvent } from "@/lib/orrery/events";
import { motionCharacters, roster } from "@/lib/party/data";
import { libraryTallies } from "@/lib/party/library";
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
const page = (id: string) => `/metro/c/${encodeURIComponent(id)}`;

/** One departure: a thing on a timer, the character it is for, and when. Ready ones have arrived. */
function Departure({ e, ready }: { e: OrreryEvent; ready: boolean }) {
  const cells = (
    <>
      <span className="due">{ready ? "Ready" : <Until at={e.at} />}</span>
      <span>{e.label}</span>
      <span className="who">{e.characterName ?? "The account"}</span>
      <span className="state">{ready ? "Arrived" : "On time"}</span>
    </>
  );
  const cls = `metro-board-row ${ready ? "ready" : ""}`;
  return e.href ? (
    <Link href={e.href} className={cls}>
      {cells}
    </Link>
  ) : (
    <div className={cls}>{cells}</div>
  );
}

/** The network as a map: the lines drawn, every station a link standing on its line. */
function Network({ lines }: { lines: MetroLine[] }) {
  const map = layNetwork(lines);
  const at = (x: number, y: number) => ({ left: `${(x / map.width) * 100}%`, top: `${(y / map.height) * 100}%` });
  return (
    <div className="metro-map" style={{ aspectRatio: `${map.width} / ${map.height}` }}>
      <svg viewBox={`0 0 ${map.width} ${map.height}`} aria-hidden>
        {map.lines.map((l) => (
          <path key={l.id} d={l.d} className={`metro-line-${l.id}`} />
        ))}
      </svg>
      <span className="metro-map-hub" style={at(map.hub.x, map.hub.y)} aria-hidden>
        <span>Central</span>
      </span>
      {map.lines.map((l) => (
        <span key={l.id} className={`metro-map-line metro-line-${l.id}`} style={{ top: at(0, l.y).top }} aria-hidden>
          {l.name}
        </span>
      ))}
      <nav aria-label="The network">
        {map.lines.flatMap((l) =>
          l.stations.map((s) => (
            <Link key={s.href} href={s.href} className={`metro-map-stop metro-line-${l.id} ${s.minor ? "minor" : ""}`} style={at(s.x, s.y)} title={`${s.label}, ${l.name}`}>
              <span>{s.label}</span>
            </Link>
          )),
        )}
      </nav>
    </div>
  );
}

/**
 * Central, Metro's first page: what is on a timer as a departure board,
 * how every part stands as its service, and the whole network as a map
 * (metro.css says why). Everything is as of each character's last save;
 * what counts time counts it live.
 */
export function MetroHome() {
  const a = account();
  const characters = roster();
  if (!a || characters.length === 0) {
    return (
      <div className="mx-auto mt-[10vh] max-w-xl border-t-[3px] border-fg pt-5">
        <h1 className="metro-title text-[30px] leading-tight text-fg">No service yet</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-fg-muted">
          {a ? "Log a character out in game with the Nirnside Snapshot addon on, and the lines open." : "Nirnside hasn't read your account yet. Settings finds your ESO folder and installs the addons."}
        </p>
        <Link href="/metro/setup" className="mt-6 inline-flex min-h-[40px] items-center rounded-[3px] bg-fg px-5 text-[15px] font-bold text-bg-elev hover:opacity-90">
          Open Settings
        </Link>
      </div>
    );
  }

  const now = currentUnix();
  const clock = resetClock(a.region === "NA" ? "NA" : "EU");
  const frame = safe(() => shellFrame(), null);
  const off = new Set(frame?.disabled ?? []);
  const members = frame?.members ?? [];
  const lines = metroLines(off, members);
  const sky = safe(() => readSky(motionCharacters(), now, clock, page), null);
  const rows = safe(() => rosterRows(a), []);
  const money = safe(() => treasury(a, characters), null);
  const col = safe(() => collectionsSummary(a), null);
  const ach = safe(() => achievementsSummary(), []);
  const plans = safe(() => planProgress(), []).filter((p) => p.all.total > 0);
  const companions = safe(() => readAccountCompanions(a.companions ?? [], gameRules().companionMaxLevel), []);
  const calendar = safe(() => raidCalendarData(), null);
  const library = safe(() => libraryTallies(), null);
  const album = safe(() => galleryTotals(), { pictures: 0, starred: 0, newest: null });

  const idle = rows.reduce((n, r) => n + (r.research?.idle ?? 0), 0);
  const dailiesKnown = rows.some((r) => r.dailies != null);
  const dailiesLeft = rows.reduce((n, r) => n + (r.dailies ? Math.max(0, r.dailies.total - r.dailies.done) : 0), 0);
  const achDone = ach.reduce((n, t) => n + t.done, 0);
  const achTotal = ach.reduce((n, t) => n + t.total, 0);
  const plansMet = plans.filter((p) => p.all.done >= p.all.total).length;
  const nextRun = (calendar?.raids ?? []).filter((r) => r.next != null).sort((x, y) => x.next!.localeCompare(y.next!) || x.raid.time.localeCompare(y.raid.time))[0];
  const shards = rows.reduce((n, r) => n + (r.skyshards?.absorbed ?? 0), 0);
  const ready = sky?.ready ?? [];
  // The reset has a row of its own at the foot of the board, for every line.
  const soon = (sky?.upcoming ?? []).filter((e) => e.kind !== "reset");
  const resetAt = nextEsoResetAt(now, clock);
  const pct = (done: number, total: number) => (total > 0 ? Math.floor((done / total) * 100) : 0);

  // How each part stands: a transit system's three words, and the plain fact after them.
  const service: Record<string, [Service, string]> = {
    inventory: ["good", money ? `${formatNumber(money.gold)} gold` : "Nothing read yet"],
    collections: ["good", col && col.pieces.total > 0 ? `${pct(col.pieces.collected, col.pieces.total)}% of set pieces collected` : "No set collection read yet"],
    achievements: [achTotal > 0 && achDone < achTotal ? "good" : "good", achTotal > 0 ? `${achDone} of ${achTotal} tracked done` : "Nothing tracked yet"],
    dailies: !dailiesKnown ? ["unknown", "No save since the reset"] : dailiesLeft > 0 ? ["attention", `${dailiesLeft} tracked ${dailiesLeft === 1 ? "daily" : "dailies"} left today`] : ["good", "All tracked dailies done"],
    companions: ["good", `${companions.length} unlocked`],
    "skill-points": ["good", shards > 0 ? `${formatNumber(shards)} skyshards absorbed` : "Skyshards, quests and dungeons"],
    gallery: ["good", `${formatNumber(album.pictures)} ${album.pictures === 1 ? "picture" : "pictures"}`],
    characters: ["good", `${members.length} characters`],
    knowledge: idle > 0 ? ["attention", `${idle} research ${idle === 1 ? "slot" : "slots"} idle`] : ["good", "Every research slot busy"],
    encyclopedia: ["good", library?.sets ? `${library.sets.have} of ${library.sets.total} sets complete` : "The live game, as scanned"],
    planner: plans.length === 0 ? ["unknown", "No plans set"] : plansMet < plans.length ? ["attention", `${plansMet} of ${plans.length} plans met`] : ["good", "Every plan met"],
    builds: ["good", "Gear, as planned"],
    raids: nextRun ? ["good", `${nextRun.raid.title}, ${dayWords(nextRun.next!)} at ${nextRun.raid.time}`] : ["unknown", "Nothing planned"],
  };
  const lineOf = new Map(PARTY_NAV.flatMap((g) => g.items.map((i) => [i.id, lines.find((l) => l.stations.some((s) => s.href === toMetroHref(i.href)))?.id ?? "system"] as const)));
  const parts = PARTY_NAV.flatMap((g) => g.items).filter((i) => service[i.id] && navItemVisible(i, off));
  // What needs the player comes first; within that, the lines in their own order.
  const order: Service[] = ["attention", "unknown", "good"];
  const listed = [...parts].sort((x, y) => order.indexOf(service[x.id][0]) - order.indexOf(service[y.id][0]));
  const departures = [...ready.slice(0, 5).map((e) => ({ e, ready: true })), ...soon.slice(0, Math.max(3, 9 - Math.min(5, ready.length))).map((e) => ({ e, ready: false }))];

  return (
    <div className="metro-home">
      <h1 className="sr-only">{a.displayName || "Your account"}: Central</h1>

      <section aria-label="Departures">
        <p className="metro-h">
          <strong>Departures</strong> what is on a timer, soonest first
        </p>
        <div className="metro-board">
          <div className="metro-board-row head" aria-hidden>
            <span>Due</span>
            <span>Service</span>
            <span>Calling at</span>
            <span className="state">Status</span>
          </div>
          {departures.map((d, i) => (
            <Departure key={i} e={d.e} ready={d.ready} />
          ))}
          <div className="metro-board-row">
            <span className="due">
              <Until at={resetAt} />
            </span>
            <span>Daily reset</span>
            <span className="who">All lines</span>
            <span className="state">On time</span>
          </div>
        </div>
        {ready.length > 5 ? <p className="mt-2 text-[13px] text-fg-muted">{ready.length} have arrived in all across the roster.</p> : null}
      </section>

      <section aria-label="Service">
        <p className="metro-h">
          <strong>Service</strong> how every part stands
        </p>
        <div className="metro-service">
          {listed.map((i) => {
            const [state, fact] = service[i.id];
            return (
              <Link key={i.id} href={toMetroHref(i.href)} className={`metro-line-${lineOf.get(i.id)}`}>
                <span className="part">{i.label}</span>
                <span className="fact">{fact}</span>
                <span className={`metro-pill ${state}`}>{SERVICE_WORDS[state]}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section aria-label="The network" className="col-span-full">
        <p className="metro-h">
          <strong>The network</strong> every page is a station; your characters are stops on the Characters line
        </p>
        <Network lines={lines} />
      </section>
    </div>
  );
}
