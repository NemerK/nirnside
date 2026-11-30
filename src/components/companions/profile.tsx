import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { EsoText } from "@/components/eso-text";
import { GameIcon } from "@/components/game-icon";
import { COMPANION_BASICS, companionShortName, type CompanionProfile, type CompanionSkillLineInput } from "@/lib/game/companions";
import type { CompanionPageData } from "@/lib/party/companions";
import { CompanionOwn, CompanionShared } from "./board";

/**
 * One companion, opened: who they are, what they give, how you get them
 * and what they do in a fight, then what the account has made of them.
 * Every line is the game's own text unless it says otherwise.
 */

const PANEL = "rounded-xl border border-border bg-surface/70 p-4";
const HEAD = "text-[15px] font-semibold text-fg";
const LABEL = "text-[12px] text-fg-subtle";
const BODY = "text-[13px] leading-relaxed text-fg-muted";

type Line = CompanionSkillLineInput;
type Ability = NonNullable<Line["abilities"]>[number];

function AbilityRow({ a }: { a: Ability }) {
  return (
    <li className={`flex gap-2.5 ${a.unlocked === false ? "opacity-60" : ""}`}>
      <GameIcon name={a.name ?? "Ability"} icon={a.icon} size={32} />
      <div className="min-w-0">
        <p className="text-[13px] text-fg">
          {a.name ?? "Ability"}
          {a.unlocked === false && a.rankRequired ? <span className="ml-2 text-[12px] text-fg-subtle">Unlocks at rank {a.rankRequired}</span> : null}
        </p>
        {a.description ? <EsoText text={a.description} className={`block ${BODY}`} /> : null}
      </div>
    </li>
  );
}

function LineCard({ line, open }: { line: Line; open: boolean }) {
  const abilities = line.abilities ?? [];
  const head = (
    <span className="flex items-baseline justify-between gap-2">
      <span className={line.active === false ? "text-fg-muted" : "text-fg"}>{line.name}</span>
      <span className="shrink-0 text-[12px] tabular-nums text-fg-subtle">{line.active === false ? "Not started" : line.rank != null ? `Rank ${line.rank}` : ""}</span>
    </span>
  );
  if (open) {
    return (
      <div className={PANEL}>
        <h3 className="text-[14px] font-semibold">{head}</h3>
        <ul className="mt-3 space-y-3">
          {abilities.map((a) => (
            <AbilityRow key={a.abilityId} a={a} />
          ))}
        </ul>
      </div>
    );
  }
  return (
    <details className="rounded-lg border border-border/60 px-3 py-2 text-[13px]">
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">{head}</summary>
      <ul className="mt-3 space-y-3">
        {abilities.map((a) => (
          <AbilityRow key={a.abilityId} a={a} />
        ))}
      </ul>
    </details>
  );
}

function Bonuses({ c }: { c: CompanionProfile }) {
  const short = companionShortName(c.name);
  const racial = c.skillLines.filter((l) => l.type === "Racial").flatMap((l) => l.abilities ?? []);
  return (
    <section className={PANEL}>
      <h2 className={HEAD}>Bonuses</h2>
      <div className="mt-3 space-y-4">
        {c.perk?.name ? (
          <div className="flex gap-2.5">
            <GameIcon name={c.perk.name} icon={c.perk.icon} size={36} />
            <div className="min-w-0">
              <p className={LABEL}>Perk, while {short} is out</p>
              <p className="text-[14px] text-fg">{c.perk.name}</p>
              {c.perk.description ? <EsoText text={c.perk.description} className={`block ${BODY}`} /> : null}
            </div>
          </div>
        ) : (
          <p className={BODY}>The perk comes with a catalog scan (/nirncatalog).</p>
        )}
        {c.keepsake ? (
          <div className="flex gap-2.5">
            <GameIcon name={c.keepsake.name} icon={c.keepsake.icon} size={36} />
            <div className="min-w-0">
              <p className={LABEL}>Keepsake, account-wide</p>
              <p className="flex items-center gap-1.5 text-[14px] text-fg">
                {c.keepsake.name}
                {c.keepsake.unlocked ? (
                  <span className="inline-flex items-center gap-1 text-[12px] text-emerald-500"><Check className="h-3.5 w-3.5" /> Unlocked</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[12px] text-fg-subtle"><Minus className="h-3.5 w-3.5" /> Not yet</span>
                )}
              </p>
              {c.keepsake.description ? <EsoText text={c.keepsake.description} className={`block ${BODY}`} /> : null}
              {c.keepsake.hint ? <p className="mt-1 text-[12px] text-fg-subtle">{c.keepsake.hint}</p> : null}
            </div>
          </div>
        ) : null}
        {racial.map((a) => (
          <div key={a.abilityId} className="flex gap-2.5">
            <GameIcon name={a.name ?? "Racial"} icon={a.icon} size={36} />
            <div className="min-w-0">
              <p className={LABEL}>Racial passive, in combat</p>
              <p className="text-[14px] text-fg">{a.name}</p>
              {a.description ? <EsoText text={a.description} className={`block ${BODY}`} /> : null}
            </div>
          </div>
        ))}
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

function Combat({ c }: { c: CompanionProfile }) {
  const short = companionShortName(c.name);
  if (c.skillLines.length === 0) {
    return (
      <section className={PANEL}>
        <h2 className={HEAD}>What {short} does in a fight</h2>
        <p className={`mt-2 ${BODY}`}>
          {c.theme ? `${short}'s three class lines are themed on the ${c.theme} (UESP, not the game). ` : ""}
          {c.owned
            ? `The game only describes a companion's skills while they are out. Summon ${short} and log out or /reloadui once, and every ability appears here with its text.`
            : `The game only describes a companion's skills once you have them out, so they appear here after you recruit ${short}.`}
        </p>
      </section>
    );
  }
  const typed = (t: string) => c.skillLines.filter((l) => l.type === t);
  const classLines = typed("Class");
  const others = c.skillLines.filter((l) => l.type !== "Class" && l.type !== "Racial");
  const groups = [...new Set(others.map((l) => l.type ?? "Other"))];
  return (
    <section>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className={HEAD}>What {short} does in a fight</h2>
        <p className="text-[13px] text-fg-muted">
          {c.theme ? `Class lines themed on the ${c.theme}. ` : ""}Figures are {short}&apos;s own at the last save with them out.
        </p>
      </div>
      {c.bar.length > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-fg-muted">
          <span className={LABEL}>On the bar now</span>
          {c.bar.map((s) => (
            <span key={s.slot} className="inline-flex items-center gap-1.5">
              <GameIcon name={s.name ?? "Ability"} icon={s.icon} size={22} />
              {s.name}
              {s.ultimate ? <span className="text-fg-subtle">(ultimate)</span> : null}
            </span>
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {classLines.map((l) => (
          <LineCard key={l.lineId} line={l} open />
        ))}
      </div>
      {groups.map((g) => (
        <div key={g} className="mt-4">
          <p className={LABEL}>{g} lines</p>
          <div className="mt-1.5 grid grid-cols-1 items-start gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {others.filter((l) => (l.type ?? "Other") === g).map((l) => (
              <LineCard key={l.lineId} line={l} open={false} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

export function CompanionProfileView({ c, data }: { c: CompanionProfile; data: CompanionPageData }) {
  const short = companionShortName(c.name);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start gap-4">
        <GameIcon name={c.name} icon={c.icon} size={64} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-2xl font-semibold text-fg">{c.name}</h1>
            <span className="text-[13px] text-fg-muted">
              {c.owned ? (c.level != null ? `Recruited, level ${c.level}${c.maxed ? " (max)" : ""}` : "Recruited") : "Not recruited"}
            </span>
          </div>
          <p className="text-[13px] text-fg-muted">
            {[c.race, c.gender, c.theme ? `${c.theme} themed` : null].filter(Boolean).join(" · ")}
          </p>
          {c.description ? <p className={`mt-2 max-w-[75ch] ${BODY}`}>{c.description}</p> : null}
          {!c.catalogued ? (
            <p className={`mt-2 ${BODY}`}>
              Run <code className="rounded bg-surface-2 px-1 text-fg">/nirncatalog</code> and <code className="rounded bg-surface-2 px-1 text-fg">/reloadui</code> for {short}&apos;s description, perk and recruiting quest.
            </p>
          ) : null}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Bonuses c={c} />
        <Recruiting c={c} />
        <section className={PANEL}>
          <h2 className={HEAD}>How companions work</h2>
          <ul className={`mt-3 list-disc space-y-1.5 pl-4 ${BODY}`}>
            {COMPANION_BASICS.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      </div>

      <Combat c={c} />

      {c.owned ? (
        <section>
          <h2 className={`mb-2 ${HEAD}`}>{short} on your account</h2>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <CompanionShared c={c} maxLevel={data.maxLevel} />
            <CompanionOwn c={c} data={data} />
          </div>
        </section>
      ) : null}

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
