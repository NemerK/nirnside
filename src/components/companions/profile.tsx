import Link from "next/link";
import { Check, ChevronDown, Minus } from "lucide-react";
import { EsoText } from "@/components/eso-text";
import { GameIcon } from "@/components/game-icon";
import {
  COMPANION_BASICS,
  companionShortName,
  keepsakeText,
  type CompanionProfile,
  type CompanionSkillLineInput,
} from "@/lib/game/companions";
import type { CompanionPageData } from "@/lib/party/companions";
import { CompanionOwn, CompanionShared } from "./board";

/**
 * One companion, opened. What leads depends on whether you have them:
 * recruited, it is the perk and your progress; not recruited, the perk and
 * how to get them. Skills follow with tooltips folded away, and the story
 * and the general rules sit at the foot. Every line is the game's own
 * text unless it says otherwise.
 */

const PANEL = "rounded-xl border border-border bg-surface/70 p-4";
const HEAD = "text-[15px] font-semibold text-fg";
const LABEL = "text-[12px] text-fg-subtle";
const BODY = "text-[13px] leading-relaxed text-fg-muted";
const FOLD = "cursor-pointer list-none [&::-webkit-details-marker]:hidden";

type Line = CompanionSkillLineInput;
type Ability = NonNullable<Line["abilities"]>[number];

/** The perk is why you pick one companion over another: it leads. */
function Perk({ c }: { c: CompanionProfile }) {
  const short = companionShortName(c.name);
  if (!c.perk?.name) {
    return <p className={`${PANEL} ${BODY}`}>{short}&apos;s perk is saved at the next logout or /reloadui (Snapshot 0.9.53 or newer).</p>;
  }
  return (
    <section className="flex items-center gap-3 rounded-xl border border-accent/40 bg-accent-soft p-4">
      <GameIcon name={c.perk.name} icon={c.perk.icon} size={44} />
      <div className="min-w-0">
        <p className={LABEL}>
          Perk{c.keepsake?.unlocked ? ", always on through the keepsake" : `, while ${short} is out`}
        </p>
        <p className="text-[16px] text-fg">
          <span className="font-semibold">{c.perk.name}.</span>{" "}
          {c.perk.description ? <EsoText text={c.perk.description} /> : null}
        </p>
      </div>
    </section>
  );
}

function Keepsake({ c }: { c: CompanionProfile }) {
  const k = c.keepsake;
  if (!k) return null;
  const { grants, story } = keepsakeText(k.description);
  return (
    <section className={PANEL}>
      <div className="flex items-start gap-3">
        <GameIcon name={k.name} icon={k.icon} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className={HEAD}>{k.name}</h3>
            {k.unlocked ? (
              <span className="inline-flex items-center gap-1 text-[13px] text-emerald-500"><Check className="h-3.5 w-3.5" /> Unlocked</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[13px] text-fg-subtle"><Minus className="h-3.5 w-3.5" /> Not yet</span>
            )}
          </div>
          <p className={LABEL}>Keepsake, for the whole account</p>
          {grants ? <p className="mt-1.5 text-[13px] text-fg">{grants}</p> : null}
          {!k.unlocked && k.hint ? <p className={`mt-1 ${BODY}`}>{k.hint}</p> : null}
          {story ? <p className="mt-1.5 text-[12px] leading-relaxed text-fg-subtle">{story}</p> : null}
        </div>
      </div>
    </section>
  );
}

function Recruiting({ c }: { c: CompanionProfile }) {
  const done = c.characters.filter((r) => r.introQuestDone);
  const asked = c.characters.filter((r) => r.introQuestDone != null);
  return (
    <section className={PANEL}>
      <h2 className={HEAD}>How to get {companionShortName(c.name)}</h2>
      <dl className="mt-3 space-y-3">
        {c.source ? (
          <div>
            <dt className={LABEL}>The game says</dt>
            <dd className="text-[13px] text-fg">{c.source}</dd>
          </div>
        ) : null}
        {c.introQuest?.name ? (
          <div>
            <dt className={LABEL}>Recruiting quest</dt>
            <dd className="text-[13px] text-fg">
              {c.introQuest.name}
              {c.introQuest.zone ? <span className="text-fg-muted">, starts in {c.introQuest.zone}</span> : null}
            </dd>
          </div>
        ) : null}
        {c.purchasable ? (
          <div>
            <dt className={LABEL}>Crown Store</dt>
            <dd className={BODY}>On sale there at the last catalog scan.</dd>
          </div>
        ) : null}
        <div>
          <dt className={LABEL}>Recruited on</dt>
          <dd className={BODY}>
            {asked.length === 0
              ? "Not saved yet. Each character records it at its next login."
              : done.length === 0
                ? `None of the ${asked.length} characters saved so far. The quest is done once per character.`
                : `${done.map((r) => r.character).join(", ")} (${done.length} of ${asked.length} saved so far).`}
          </dd>
        </div>
      </dl>
    </section>
  );
}

/** An ability by name; its tooltip opens on click. */
function AbilityRow({ a }: { a: Ability }) {
  const head = (
    <span className={`flex items-center gap-2.5 ${a.unlocked === false ? "opacity-55" : ""}`}>
      <GameIcon name={a.name ?? "Ability"} icon={a.icon} size={28} />
      <span className="min-w-0 flex-1 text-[13px] text-fg">
        {a.name ?? "Ability"}
        {a.unlocked === false && a.rankRequired ? <span className="ml-2 text-[12px] text-fg-subtle">rank {a.rankRequired}</span> : null}
      </span>
      {a.description ? <ChevronDown className="h-3.5 w-3.5 shrink-0 text-fg-subtle transition-transform group-open:rotate-180" aria-hidden /> : null}
    </span>
  );
  if (!a.description) return <li>{head}</li>;
  return (
    <li>
      <details className="group">
        <summary className={FOLD}>{head}</summary>
        <EsoText text={a.description} className={`mt-1.5 block pl-[38px] ${BODY}`} />
      </details>
    </li>
  );
}

function LineCard({ line }: { line: Line }) {
  return (
    <div className={PANEL}>
      <h3 className="flex items-baseline justify-between gap-2 text-[14px] font-semibold text-fg">
        {line.name}
        <span className="shrink-0 text-[12px] font-normal tabular-nums text-fg-subtle">{line.rank != null ? `Rank ${line.rank}` : ""}</span>
      </h3>
      <ul className="mt-2.5 space-y-2">
        {(line.abilities ?? []).map((a) => (
          <AbilityRow key={a.abilityId} a={a} />
        ))}
      </ul>
    </div>
  );
}

function LineFold({ line }: { line: Line }) {
  return (
    <details className="group/line rounded-lg border border-border/60 px-3 py-2 text-[13px]">
      <summary className={`${FOLD} flex items-baseline justify-between gap-2`}>
        <span className={line.active === false ? "text-fg-muted" : "text-fg"}>{line.name}</span>
        <span className="shrink-0 text-[12px] tabular-nums text-fg-subtle">{line.active === false ? "Not started" : line.rank != null ? `Rank ${line.rank}` : ""}</span>
      </summary>
      <ul className="mt-2.5 space-y-2">
        {(line.abilities ?? []).map((a) => (
          <AbilityRow key={a.abilityId} a={a} />
        ))}
      </ul>
    </details>
  );
}

function Skills({ c }: { c: CompanionProfile }) {
  const short = companionShortName(c.name);
  if (c.skillLines.length === 0) {
    return (
      <section className={PANEL}>
        <h2 className={HEAD}>Skills</h2>
        <p className={`mt-2 ${BODY}`}>
          {c.theme ? `${short}'s three class lines are themed on the ${c.theme} (UESP, not the game). ` : ""}
          {c.owned
            ? `The game only describes a companion's skills while they are summoned, and Nirnside reads whoever is out when the game saves. Summon ${short}, then log out or /reloadui, and every ability appears here.`
            : `The game only describes a companion's skills once you have them out, so they appear here after you recruit ${short}.`}
        </p>
      </section>
    );
  }
  const classLines = c.skillLines.filter((l) => l.type === "Class");
  const racial = c.skillLines.filter((l) => l.type === "Racial").flatMap((l) => l.abilities ?? []);
  const others = c.skillLines.filter((l) => l.type !== "Class" && l.type !== "Racial");
  const groups = [...new Set(others.map((l) => l.type ?? "Other"))];
  return (
    <section>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className={HEAD}>Skills</h2>
        <p className="text-[13px] text-fg-muted">{c.theme ? `Class lines themed on the ${c.theme}. ` : ""}Click an ability for its tooltip.</p>
      </div>
      {racial.map((a) => (
        <p key={a.abilityId} className="mb-3 flex items-center gap-2.5 text-[13px] text-fg-muted">
          <GameIcon name={a.name ?? "Racial"} icon={a.icon} size={28} />
          <span>
            <span className="text-fg">{a.name}</span> <span className="text-fg-subtle">(racial passive)</span>
            {a.description ? <> <EsoText text={a.description} /></> : null}
          </span>
        </p>
      ))}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        {classLines.map((l) => (
          <LineCard key={l.lineId} line={l} />
        ))}
      </div>
      {groups.map((g) => (
        <div key={g} className="mt-4">
          <p className={LABEL}>{g} lines</p>
          <div className="mt-1.5 grid grid-cols-1 items-start gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {others.filter((l) => (l.type ?? "Other") === g).map((l) => (
              <LineFold key={l.lineId} line={l} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

/** The story and the rules every companion shares: there when wanted, out of the way otherwise. */
function SmallPrint({ c, withSource }: { c: CompanionProfile; withSource: boolean }) {
  const short = companionShortName(c.name);
  return (
    <details className="group rounded-xl border border-border/60 px-4 py-3">
      <summary className={`${FOLD} flex items-center justify-between gap-2 text-[13px] text-fg-muted`}>
        About {short}, and how companions work
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="mt-3 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          {c.description ? <p className={`max-w-[70ch] ${BODY}`}>{c.description}</p> : null}
          {withSource && c.source ? (
            <p className={BODY}>
              {c.source}
              {c.introQuest?.zone ? ` The quest starts in ${c.introQuest.zone}.` : ""}
            </p>
          ) : null}
        </div>
        <ul className={`list-disc space-y-1.5 pl-4 ${BODY}`}>
          {COMPANION_BASICS.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </details>
  );
}

export function CompanionProfileView({ c, data }: { c: CompanionProfile; data: CompanionPageData }) {
  const short = companionShortName(c.name);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        <GameIcon name={c.name} icon={c.icon} size={56} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold text-fg">{c.name}</h1>
          <p className="text-[13px] text-fg-muted">
            {[c.owned ? (c.level != null ? `Recruited, level ${c.level}${c.maxed ? " (max)" : ""}` : "Recruited") : "Not recruited", c.race, c.gender, c.theme ? `${c.theme} themed` : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </header>

      <Perk c={c} />

      {!c.catalogued ? (
        <p className={`${PANEL} ${BODY}`}>
          Run <code className="rounded bg-surface-2 px-1 text-fg">/nirncatalog</code> and <code className="rounded bg-surface-2 px-1 text-fg">/reloadui</code> for {short}&apos;s perk, story and recruiting quest.
        </p>
      ) : null}

      {c.owned ? (
        <section>
          <h2 className={`mb-2 ${HEAD}`}>Your progress</h2>
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
            <CompanionShared c={c} maxLevel={data.maxLevel} />
            <div className="space-y-4">
              <CompanionOwn c={c} data={data} />
              <Keepsake c={c} />
            </div>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <Recruiting c={c} />
          <Keepsake c={c} />
        </div>
      )}

      <Skills c={c} />

      <SmallPrint c={c} withSource={c.owned} />

      <nav aria-label="Other companions" className="flex flex-wrap gap-2 border-t border-border pt-4">
        {data.guide.companions.map((o) => (
          <Link
            key={o.collectibleId}
            href={`/companions/${o.collectibleId}`}
            aria-current={o.collectibleId === c.collectibleId ? "page" : undefined}
            className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[13px] ${o.collectibleId === c.collectibleId ? "border-accent/50 bg-accent-soft text-fg" : "border-border text-fg-muted hover:text-fg"}`}
          >
            <GameIcon name={o.name} icon={o.icon} size={22} />
            {o.name}
          </Link>
        ))}
      </nav>
    </div>
  );
}
