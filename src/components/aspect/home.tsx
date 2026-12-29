import type { CSSProperties } from "react";
import Link from "next/link";
import { Ago, Until } from "@/components/live-time";
import { ASPECT_LIGHT, ROLE_WORDS, aspectClass } from "@/lib/aspect/classes";
import { toAspectHref } from "@/lib/aspect/links";
import { resetClock } from "@/lib/db/game-knowledge";
import { officialRoles } from "@/lib/db/roles";
import { formatNumber } from "@/lib/format";
import { currentUnix } from "@/lib/game/daily-reset";
import { readSky, type OrreryEvent } from "@/lib/orrery/events";
import { motionCharacters, roster } from "@/lib/party/data";
import { account } from "@/lib/party/overview";
import { partsInOrder, partStatus, type PartState } from "@/lib/party/part-status";
import { shellFrame } from "@/lib/party/shell";
import { AspectEmblem } from "./emblem";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}
const page = (id: string, rest = "") => `/aspect/c/${encodeURIComponent(id)}${rest}`;

/** How a part stands, in plain words; the fact stands beside it. Told apart by shape as well as colour (aspect.css). */
const STATE_WORDS: Record<PartState, string> = { good: "In order", attention: "Needs you", unknown: "No save says" };

function Timed({ e, ready }: { e: OrreryEvent; ready: boolean }) {
  const cells = (
    <>
      <span className="what">{e.label}</span>
      <span className="who">{e.characterName ?? "The account"}</span>
      <span className="when">{ready ? "Ready" : <Until at={e.at} />}</span>
    </>
  );
  const cls = `aspect-row ${ready ? "ready" : ""}`;
  return e.href ? (
    <Link href={e.href} className={cls}>
      {cells}
    </Link>
  ) : (
    <div className={cls}>{cells}</div>
  );
}

/**
 * Aspect's first page: the company. Every character as a crest in their
 * class's light, with the role the player gave them and what is waiting
 * for them; then what is on a timer (`readSky`, as on every look's first
 * page) and how every part stands (`partStatus`). Everything is as of each
 * character's last save; what counts time counts it live.
 */
export function AspectHome() {
  const a = account();
  const characters = roster();
  if (!a || characters.length === 0) {
    return (
      <div className="aspect-plate mx-auto mt-[10vh] max-w-xl p-8">
        <h1 className="aspect-title text-[28px] leading-tight text-fg">Nobody here yet</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-fg-muted">
          {a ? "Log a character out in game with the Nirnside Snapshot addon on, and they appear here under their class." : "Nirnside hasn't read your account yet. Settings finds your ESO folder and installs the addons."}
        </p>
        <Link href="/aspect/setup" className="aspect-go mt-6">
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
  const roles = safe(() => officialRoles(), {});
  const sky = safe(() => readSky(motionCharacters(), now, clock, page), null);
  const ready = sky?.ready ?? [];
  const soon = (sky?.upcoming ?? []).filter((e) => e.kind !== "reset");
  const readyBy = new Map<string, number>();
  for (const e of ready) if (e.characterId) readyBy.set(e.characterId, (readyBy.get(e.characterId) ?? 0) + 1);
  const shownReady = ready.slice(0, 5);
  const timed = [...shownReady.map((e) => ({ e, ready: true })), ...soon.slice(0, 10 - shownReady.length).map((e) => ({ e, ready: false }))];
  const parts = partsInOrder(safe(() => partStatus(), {}), off);

  return (
    <div className="aspect-home">
      <header>
        <h1 className="aspect-home-title">{a.displayName || "Your account"}</h1>
        <p className="aspect-home-sub">
          {members.length} {members.length === 1 ? "character" : "characters"}
          {ready.length > 0 ? `, ${ready.length} ${ready.length === 1 ? "thing" : "things"} ready` : ""}. Open one to see them in their class&apos;s light.
        </p>
      </header>

      <section aria-label="Characters" className="aspect-company">
        {members.map((m) => {
          const cls = aspectClass(m.className);
          const light = cls ? ASPECT_LIGHT[cls] : null;
          const role = roles[m.id];
          const n = readyBy.get(m.id) ?? 0;
          return (
            <Link key={m.id} href={page(m.id)} className={`aspect-crest ${n > 0 ? "has-ready" : ""}`} style={light ? ({ "--a": light.a, "--b": light.b } as CSSProperties) : undefined}>
              <span className="ring">
                <AspectEmblem cls={cls} />
              </span>
              <span className="min-w-0">
                <span className="who">{m.name}</span>
                <span className="kind">
                  {m.className}
                  {role ? ` · ${ROLE_WORDS[role]}` : ""}
                </span>
                <span className="facts">
                  {m.level >= 50 ? `Champion ${formatNumber(m.championPoints)}` : `Level ${m.level}`}
                  {m.lastSeen != null ? (
                    <>
                      {" · "}
                      <Ago at={m.lastSeen} />
                    </>
                  ) : (
                    " · not read yet"
                  )}
                </span>
              </span>
              {n > 0 ? <span className="ready">{n} ready</span> : null}
            </Link>
          );
        })}
      </section>

      <div className="aspect-home-two">
        <section aria-label="On a timer" className="aspect-plate">
          <header className="aspect-plate-head">
            <h2>On a timer</h2>
            <p>What is ready, then what comes soonest</p>
          </header>
          {timed.length > 0 ? (
            <div className="aspect-rows">
              {timed.map((t, i) => (
                <Timed key={i} e={t.e} ready={t.ready} />
              ))}
            </div>
          ) : (
            <p className="aspect-more">Nothing is on a timer.</p>
          )}
          {ready.length > shownReady.length ? <p className="aspect-more">{ready.length} ready in all across the roster.</p> : null}
        </section>

        <section aria-label="The account" className="aspect-plate">
          <header className="aspect-plate-head">
            <h2>The account</h2>
            <p>How every part stands</p>
          </header>
          <div className="aspect-rows">
            {parts.map((s) => (
              <Link key={s.id} href={toAspectHref(s.href)} className={`aspect-row ${s.state}`}>
                <span className="what">{s.label}</span>
                <span className="who">{s.fact}</span>
                <span className="state">{STATE_WORDS[s.state]}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
