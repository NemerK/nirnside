import Link from "next/link";
import { Until } from "@/components/live-time";
import { PARTY_NAV } from "@/components/party/areas";
import { resetClock } from "@/lib/db/game-knowledge";
import { currentUnix, nextEsoResetAt } from "@/lib/game/daily-reset";
import { metroLines } from "@/lib/metro/lines";
import { toMetroHref } from "@/lib/metro/links";
import { layNetwork, SERVICE_WORDS, type MetroLine } from "@/lib/metro/network";
import { readSky, type OrreryEvent } from "@/lib/orrery/events";
import { motionCharacters, roster } from "@/lib/party/data";
import { partsInOrder, partStatus } from "@/lib/party/part-status";
import { account } from "@/lib/party/overview";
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
  const ready = sky?.ready ?? [];
  // The reset has a row of its own at the foot of the board, for every line.
  const soon = (sky?.upcoming ?? []).filter((e) => e.kind !== "reset");
  const resetAt = nextEsoResetAt(now, clock);
  // How each part stands (lib/party/part-status.ts), in a transit system's three words.
  const status = safe(() => partStatus(), {});
  const lineOf = new Map(PARTY_NAV.flatMap((g) => g.items.map((i) => [i.id, lines.find((l) => l.stations.some((st) => st.href === toMetroHref(i.href)))?.id ?? "system"] as const)));
  const listed = partsInOrder(status, off);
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
          {listed.map((i) => (
            <Link key={i.id} href={toMetroHref(i.href)} className={`metro-line-${lineOf.get(i.id)}`}>
              <span className="part">{i.label}</span>
              <span className="fact">{i.fact}</span>
              <span className={`metro-pill ${i.state}`}>{SERVICE_WORDS[i.state]}</span>
            </Link>
          ))}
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
