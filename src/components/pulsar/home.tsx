import Link from "next/link";
import { Until } from "@/components/live-time";
import { resetClock } from "@/lib/db/game-knowledge";
import { currentUnix } from "@/lib/game/daily-reset";
import { readSky, type OrreryEvent } from "@/lib/orrery/events";
import { motionCharacters, roster } from "@/lib/party/data";
import { account } from "@/lib/party/overview";
import { partsInOrder, partStatus, type PartState } from "@/lib/party/part-status";
import { shellFrame } from "@/lib/party/shell";
import { toPulsarHref } from "@/lib/pulsar/links";
import { layScope } from "@/lib/pulsar/scope";
import { ScopeView } from "./scope";
import { ScopeDrawn } from "./scope-drawn";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}
const page = (id: string, rest = "") => `/pulsar/c/${encodeURIComponent(id)}${rest}`;

/** How a part stands, in a console's words; the plain fact stands beside it. */
const STATE_WORDS: Record<PartState, string> = { good: "Nominal", attention: "Needs you", unknown: "No signal" };

/** One contact: a thing on a timer, whose it is, and when. */
function Contact({ e, ready }: { e: OrreryEvent; ready: boolean }) {
  const cells = (
    <>
      <i className={`mark ${e.kind}`} aria-hidden />
      <span className="what">{e.label}</span>
      <span className="who">{e.characterName ?? "The account"}</span>
      <span className="when">{ready ? "Ready" : <Until at={e.at} />}</span>
    </>
  );
  const cls = `pulsar-contact ${ready ? "ready" : ""}`;
  return e.href ? (
    <Link href={e.href} className={cls}>
      {cells}
    </Link>
  ) : (
    <div className={cls}>{cells}</div>
  );
}

/**
 * The scope, Pulsar's first page: everything on a timer plotted by whose
 * it is and how soon (lib/pulsar/scope.ts), the same things as a list, and
 * how every part of Nirnside stands. Everything is as of each character's
 * last save; what counts time counts it live.
 */
export function PulsarHome() {
  const a = account();
  const characters = roster();
  if (!a || characters.length === 0) {
    return (
      <div className="pulsar-panel mx-auto mt-[10vh] max-w-xl p-7">
        <h1 className="pulsar-title text-[26px] leading-tight text-fg">No signal yet</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-fg-muted">
          {a ? "Log a character out in game with the Nirnside Snapshot addon on, and the scope fills." : "Nirnside hasn't read your account yet. Settings finds your ESO folder and installs the addons."}
        </p>
        <Link href="/pulsar/setup" className="pulsar-go mt-6">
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
  const sky = safe(() => readSky(motionCharacters(), now, clock, page), null);
  const scope = layScope(sky ?? { now, ready: [], upcoming: [] }, members, (id) => page(id));
  const ready = sky?.ready ?? [];
  const soon = (sky?.upcoming ?? []).filter((e) => e.kind !== "reset");
  const shownReady = ready.slice(0, 6);
  const contacts = [...shownReady.map((e) => ({ e, ready: true })), ...soon.slice(0, 14 - shownReady.length).map((e) => ({ e, ready: false }))];
  const systems = partsInOrder(safe(() => partStatus(), {}), off);
  const waiting = scope.spokes.filter((s) => s.ready > 0).length;

  return (
    <div className="pulsar-home">
      <h1 className="sr-only">{a.displayName || "Your account"}: the scope</h1>

      <section aria-label="The scope" className="pulsar-panel pulsar-home-scope">
        <header className="pulsar-head">
          <h2>Scope</h2>
          <p>Each spoke is a character. The nearer the middle, the sooner.</p>
        </header>
        <ScopeView scope={scope} />
        <ScopeDrawn />
        <dl className="pulsar-figures">
          <div className={scope.ready > 0 ? "ready" : ""}>
            <dt>Ready now</dt>
            <dd>{scope.ready}</dd>
          </div>
          <div>
            <dt title="Characters with something ready">Awaiting you</dt>
            <dd>
              {waiting}
              <small> of {members.length}</small>
            </dd>
          </div>
          <div>
            <dt>On the way</dt>
            <dd>{scope.coming}</dd>
          </div>
          <div>
            <dt>Next</dt>
            <dd className="words">{soon[0] ? <Until at={soon[0].at} /> : "Nothing"}</dd>
          </div>
        </dl>
      </section>

      <div className="pulsar-home-side">
        <section aria-label="Contacts" className="pulsar-panel">
          <header className="pulsar-head">
            <h2>Contacts</h2>
            <p>What is on a timer, soonest first</p>
          </header>
          {contacts.length > 0 ? (
            <div className="pulsar-contacts">
              {contacts.map((c, i) => (
                <Contact key={i} e={c.e} ready={c.ready} />
              ))}
            </div>
          ) : (
            <p className="px-4 pb-4 text-[14px] text-fg-muted">Nothing is on a timer.</p>
          )}
          {ready.length > shownReady.length ? <p className="pulsar-more">{ready.length} ready in all across the roster.</p> : null}
        </section>
      </div>

      <section aria-label="Systems" className="pulsar-panel pulsar-home-systems">
        <header className="pulsar-head">
          <h2>Systems</h2>
          <p>How every part stands</p>
        </header>
        <div className="pulsar-systems">
          {systems.map((s) => (
            <Link key={s.id} href={toPulsarHref(s.href)} className={s.state}>
              <span className="part">{s.label}</span>
              <span className="state">{STATE_WORDS[s.state]}</span>
              <span className="fact">{s.fact}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
