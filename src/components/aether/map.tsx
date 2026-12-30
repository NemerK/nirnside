import Link from "next/link";
import { PartChip } from "@/components/aether/shell";
import { CheckBox } from "@/components/check-box";
import { Countdown } from "@/components/countdown";
import { Meter, Ring } from "@/components/gauges";
import { Ago, Until } from "@/components/live-time";
import { sceneFor } from "@/components/art/area";
import { Scene } from "@/components/art/scenes";
import { PARTY_NAV, navItemVisible } from "@/components/party/areas";
import { Crest } from "@/components/party/character-switcher";
import { dayWords } from "@/components/raids/words";
import { catalogCount } from "@/lib/db/catalog-queries";
import { galleryCounts, galleryTotals, listWall } from "@/lib/db/gallery";
import { gameRules, resetClock } from "@/lib/db/game-knowledge";
import { formatNumber } from "@/lib/format";
import { readAccountCompanions } from "@/lib/game/companions";
import { currentUnix, nextEsoResetAt } from "@/lib/game/daily-reset";
import { readSky, type OrreryEvent } from "@/lib/orrery/events";
import { motionCharacters, roster } from "@/lib/party/data";
import { account, achievementsSummary, collectionsSummary, planProgress, rosterRows, treasury } from "@/lib/party/overview";
import { libraryTallies } from "@/lib/party/library";
import { raidCalendarData } from "@/lib/party/raids";
import { shellFrame } from "@/lib/party/shell";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

const NAV = new Map(PARTY_NAV.flatMap((g) => g.items).map((i) => [i.id, i] as const));
/** Where each part's tile stands on the map (aether.css `.aether-tiles`). */
const AREA: Record<string, string> = {
  characters: "ros",
  dailies: "dai",
  gallery: "gal",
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

/** The part's own scene (components/art), faint in the foot of its tile, in the part's colour. */
function TileArt({ href }: { href: string }) {
  return (
    <span className="aether-tile-art" aria-hidden>
      <Scene kind={sceneFor(href)} fit="tall" />
    </span>
  );
}

/** One line of a tile: a thing, and how it stands. */
function Line({ name, value, done }: { name: React.ReactNode; value: React.ReactNode; done?: boolean }) {
  return (
    <span className="aether-line">
      <span className="min-w-0 truncate">{name}</span>
      <span className={`shrink-0 tabular-nums ${done ? "text-ok" : "text-fg"}`}>{value}</span>
    </span>
  );
}

/**
 * A part's tile, and nothing of it empty (owner, 29 December 2026: "a tiny
 * icon on top left, while the actual block itself is empty"): its sign and
 * name, the one figure it says first (`glance`), then a line for each
 * further thing worth knowing (the children), and its scene in the foot.
 * Lines that do not fit a small window are left out whole, never cut
 * (aether.css `.aether-lines`). The whole tile opens the part.
 */
function Tile({ id, off, root, className = "", glance, children }: { id: string; off: Set<string>; root: string; className?: string; glance?: React.ReactNode; children?: React.ReactNode }) {
  const item = NAV.get(id);
  if (!item || !navItemVisible(item, off)) return null;
  const href = `${root}${item.href.slice("/party".length)}`;
  return (
    <Link href={href} data-place={href} className={`aether-tile aether-app-${id} ${className}`} style={{ gridArea: AREA[id] }}>
      <TileArt href={href} />
      <span className="aether-tile-head">
        <PartChip id={id} icon={item.icon} />
        {item.label}
      </span>
      {glance}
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
/**
 * `root` is the first address of the look the map is drawn in: Aether's
 * own unless another look that is this space says so (Prism, "/prism").
 */
export function AetherMap({ root = "/aether" }: { root?: string } = {}) {
  const page = (id: string) => `${root}/c/${encodeURIComponent(id)}`;
  const a = account();
  const characters = roster();
  if (!a || characters.length === 0) {
    return (
      <div className="aether-tile mx-auto mt-[12vh] max-w-xl !cursor-default !p-8">
        <h1 className="aether-title text-[28px] leading-tight text-fg">Nothing here yet</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-fg-muted">
          {a ? "Log a character out in game with the Nirnside Snapshot addon on, and it appears here." : "Nirnside hasn't read your account yet. Settings finds your ESO folder and installs the addons."}
        </p>
        <Link href={`${root}/setup`} className="mt-6 inline-flex min-h-[40px] items-center self-start rounded-[12px] bg-accent px-5 text-[15px] font-semibold text-accent-fg hover:brightness-110">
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
  const library = safe(() => libraryTallies(), null);
  const album = safe(() => galleryTotals(), { pictures: 0, starred: 0, newest: null });
  const latest = album.pictures > 0 ? safe(() => listWall(), []).slice(0, 3) : [];
  const pictured = safe(() => [...galleryCounts("character")], [])
    .map(([id, n]) => ({ id, n, name: members.find((m) => m.id === id)?.name ?? null }))
    .filter((x) => x.name)
    .sort((x, y) => y.n - x.n);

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
  const idlers = rows.filter((r) => (r.research?.idle ?? 0) > 0).sort((x, y) => y.research!.idle - x.research!.idle);
  const finished = rows.reduce((n, r) => n + (r.research?.finished ?? 0), 0);
  const behind = rows.filter((r) => r.dailies && r.dailies.total > r.dailies.done).sort((x, y) => y.dailies!.total - y.dailies!.done - (x.dailies!.total - x.dailies!.done));
  const closest = plans.filter((p) => p.all.done < p.all.total).sort((x, y) => y.all.done / y.all.total - x.all.done / x.all.total);
  const runs = (calendar?.raids ?? []).filter((r) => r.next != null).sort((x, y) => x.next!.localeCompare(y.next!) || x.raid.time.localeCompare(y.raid.time));
  const purse = (money?.currencies ?? []).filter((c) => c.key !== "gold" && c.value > 0).sort((x, y) => y.value - x.value);
  const shards = rows.reduce((n, r) => n + (r.skyshards?.absorbed ?? 0), 0);
  const first = (name: string) => name.split(/[\s-]/)[0];
  const moments = [...ready.slice(0, 4), ...soon.slice(0, Math.max(0, 5 - Math.min(4, ready.length)))];

  return (
    <div className="aether-tiles">
      <h1 className="sr-only">{a.displayName || "Your account"}: the map</h1>

      <section className="aether-tile aether-app-home" style={{ gridArea: "now" }} aria-label="Waiting for you">
        <TileArt href={root} />
        <p className="aether-tile-head">
          <PartChip id="home" icon="home" />
          {waiting === 0 ? "All clear" : "Waiting for you"}
        </p>
        {waiting === 0 && soon.length === 0 ? (
          <p className="aether-tile-note mt-auto">Every research slot is busy and today&rsquo;s tracked dailies are done.</p>
        ) : (
          <div className="mt-1 min-h-0 flex-1 overflow-hidden">
            {idle > 0 ? (
              <Link href={`${root}/knowledge`} className="aether-row" data-step>
                <span className="text-fg">Research slots with nothing in them</span>
                <span className="text-[13px] text-fg-muted">{idle}</span>
              </Link>
            ) : null}
            {dailiesLeft > 0 ? (
              <Link href={`${root}/dailies`} className="aether-row" data-step>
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
        <section className="aether-tile aether-app-characters" data-place={`${root}/characters`} style={{ gridArea: AREA.characters }} aria-label="Roster">
          <TileArt href={`${root}/characters`} />
          <Link href={`${root}/characters`} className="aether-tile-head" data-step>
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

      <Tile root={root}
        id="dailies"
        off={off}
        glance={
          <span className="aether-glance col">
            <span className="aether-figure flex items-center gap-2.5">
              {dailiesKnown ? dailiesLeft : "–"}
              {dailiesKnown && dailiesLeft === 0 ? <CheckBox state="done" title="All tracked dailies done" /> : null}
            </span>
            <span className="aether-tile-note">{!dailiesKnown ? "no save since the reset" : dailiesLeft === 0 ? "all tracked dailies done" : "left today"}</span>
          </span>
        }
      >
        <span className="aether-lines">
          <Line name="Until the reset" value={<Countdown to={resetAt} />} />
          {behind.slice(0, 4).map((r) => (
            <Line key={r.id} name={first(r.name)} value={`${r.dailies!.total - r.dailies!.done} left`} />
          ))}
        </span>
      </Tile>

      <Tile root={root}
        id="gallery"
        off={off}
        glance={
          <span className="aether-glance col">
            <span className="aether-figure small">{formatNumber(album.pictures)}</span>
            <span className="aether-tile-note">{album.pictures === 1 ? "picture" : "pictures"}</span>
          </span>
        }
      >
        <span className="aether-lines">
          {album.pictures === 0 ? <Line name="Drop your first one in" value="" /> : null}
          {album.starred > 0 ? <Line name="Starred" value={formatNumber(album.starred)} /> : null}
          {album.newest ? <Line name="Newest" value={<Ago at={Math.floor(album.newest / 1000)} />} /> : null}
          {pictured.slice(0, 2).map((x) => (
            <Line key={x.id} name={first(x.name!)} value={x.n} />
          ))}
        </span>
        {latest.length > 0 ? (
          <span className="aether-tile-pics" aria-hidden>
            {latest.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.id} src={`/api/gallery/picture/${p.id}?small=1${p.thumb ? "&t=1" : ""}`} alt="" loading="lazy" decoding="async" />
            ))}
          </span>
        ) : null}
      </Tile>

      <Tile root={root}
        id="inventory"
        off={off}
        glance={
          <span className="aether-glance col">
            <span className="aether-figure small text-gold">{money ? formatNumber(money.gold) : "–"}</span>
            <span className="aether-tile-note">gold{money && money.bankGold > 0 ? `, ${formatNumber(money.bankGold)} banked` : ""}</span>
          </span>
        }
      >
        <span className="aether-lines">
          {purse.slice(0, 4).map((c) => (
            <Line key={c.key} name={c.label} value={formatNumber(c.value)} />
          ))}
        </span>
      </Tile>

      <Tile root={root}
        id="collections"
        off={off}
        glance={
          <span className="aether-glance">
            <Ring parts={[{ value: col?.pieces.collected ?? 0, color: "var(--accent)" }]} total={col?.pieces.total || 1} size={58} stroke={7} label="Set pieces collected">
              <span className="aether-title text-[13px] text-fg">{pct(col?.pieces.collected ?? 0, col?.pieces.total ?? 0)}%</span>
            </Ring>
            <span className="aether-tile-note min-w-0">{col && col.pieces.total > 0 ? `${formatNumber(col.pieces.collected)} of ${formatNumber(col.pieces.total)} set pieces` : "no set collection read yet"}</span>
          </span>
        }
      >
        <span className="aether-lines">
          {col && col.styles.total > 0 ? <Line name="Outfit styles" value={`${formatNumber(col.styles.unlocked)} / ${formatNumber(col.styles.total)}`} /> : null}
          {col && col.mythics.length > 0 ? <Line name="Mythics" value={`${col.mythics.filter((m) => m.collected).length} / ${col.mythics.length}`} /> : null}
          {(col?.closest ?? []).slice(0, 2).map((c) => (
            <Line key={c.name} name={c.name} value={`${c.collected} / ${c.total}`} />
          ))}
        </span>
      </Tile>

      <Tile root={root}
        id="planner"
        off={off}
        glance={
          plans.length === 0 ? (
            <span className="aether-tile-note aether-glance">No plans set. The Planner is where a character gets targets.</span>
          ) : (
            <span className="aether-glance col">
              <span className="flex items-baseline gap-2.5">
                <span className="aether-figure">{plansMet}</span>
                <span className="aether-tile-note">
                  of {plans.length} {plans.length === 1 ? "plan" : "plans"} met · {stepsDone} of {steps} steps
                </span>
              </span>
              <span className="mt-2 block">
                <Meter value={stepsDone} max={steps} color="var(--ok)" label="Steps reached" className="h-2" />
              </span>
            </span>
          )
        }
      >
        <span className="aether-lines cols">
          {closest.slice(0, 8).map((p) => (
            <Line key={p.id} name={first(p.name)} value={`${p.all.done} / ${p.all.total}`} />
          ))}
        </span>
      </Tile>

      <Tile root={root}
        id="knowledge"
        off={off}
        glance={
          <span className="aether-glance col">
            <span className="aether-figure flex items-center gap-2.5">
              {idle}
              {idle === 0 ? <CheckBox state="done" title="Every research slot busy" /> : null}
            </span>
            <span className="aether-tile-note">{idle === 0 ? "every research slot busy" : idle === 1 ? "research slot idle" : "research slots idle"}</span>
          </span>
        }
      >
        <span className="aether-lines">
          {finished > 0 ? <Line name="Finished, to collect" value={finished} done /> : null}
          {idlers.slice(0, finished > 0 ? 3 : 4).map((r) => (
            <Line key={r.id} name={first(r.name)} value={`${r.research!.idle} idle`} />
          ))}
        </span>
      </Tile>

      <Tile root={root}
        id="encyclopedia"
        off={off}
        glance={
          <span className="aether-glance col">
            <span className="aether-figure small">{sets > 0 ? formatNumber(sets) : "–"}</span>
            <span className="aether-tile-note">sets in the live game</span>
          </span>
        }
      >
        <span className="aether-lines">
          {library?.sets ? <Line name="Sets complete" value={`${library.sets.have} / ${library.sets.total}`} /> : null}
          {library?.skills ? <Line name="Skill lines" value={`${library.skills.have} / ${library.skills.total}`} /> : null}
          {library?.scribing ? <Line name="Scripts" value={`${library.scribing.have} / ${library.scribing.total}`} /> : null}
          {library?.houses ? <Line name="Houses" value={`${library.houses.have} / ${library.houses.total}`} /> : null}
        </span>
      </Tile>

      <Tile root={root}
        id="achievements"
        off={off}
        glance={
          <span className="aether-glance">
            <Ring parts={[{ value: achDone, color: "var(--ok)" }]} total={Math.max(achTotal, 1)} size={58} stroke={7} label="Tracked achievements done">
              <span className="aether-title text-[13px] text-fg">{pct(achDone, achTotal)}%</span>
            </Ring>
            <span className="aether-tile-note min-w-0">{achTotal > 0 ? `${achDone} of ${achTotal} tracked done` : "nothing tracked yet"}</span>
          </span>
        }
      >
        <span className="aether-lines">
          {ach
            .filter((t) => t.total > 0)
            .slice(0, 4)
            .map((t) => (
              <Line key={t.label} name={t.label} value={`${t.done} / ${t.total}`} done={t.done >= t.total} />
            ))}
        </span>
      </Tile>

      <Tile root={root}
        id="raids"
        off={off}
        glance={
          nextRun ? (
            <span className="aether-glance col">
              <span className="aether-tile-next">{nextRun.raid.title}</span>
              <span className="aether-tile-note">
                {dayWords(nextRun.next!)} at {nextRun.raid.time}
              </span>
            </span>
          ) : (
            <span className="aether-tile-note aether-glance">Nothing planned. Add a raid or a dungeon run.</span>
          )
        }
      >
        <span className="aether-lines">
          {runs.slice(1, 4).map((r) => (
            <Line key={r.raid.id} name={r.raid.title} value={dayWords(r.next!)} />
          ))}
        </span>
      </Tile>

      <Tile root={root} id="companions" off={off} className="slim" glance={<span className="aether-tile-note">{companions.length} unlocked{companions.length > 0 ? `, ${companions.filter((c) => c.maxed).length} at their highest` : ""}</span>} />
      <Tile root={root} id="skill-points" off={off} className="slim" glance={<span className="aether-tile-note">{shards > 0 ? `${formatNumber(shards)} skyshards absorbed` : "Skyshards, quests and dungeons"}</span>} />
      <Tile root={root} id="builds" off={off} className="slim" glance={<span className="aether-tile-note">Gear, as planned</span>} />
      <Tile root={root} id="setup" off={off} className="slim" glance={<span className="aether-tile-note">Looks, the game, updates</span>} />
    </div>
  );
}
