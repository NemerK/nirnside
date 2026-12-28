"use client";

import { useEffect, useState } from "react";
import { findPicked, keptForm, pickKey } from "@/lib/skills/pick";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Badge, Card, SectionTitle } from "@/components/ui";
import { GameIcon } from "@/components/game-icon";
import { SourceBadge } from "@/components/source-badge";
import { EsoText } from "@/components/eso-text";
import { SkillHover } from "@/components/skill-hover";
import { Ago } from "@/components/live-time";
import type { AbilitySlotView, AbilityView, SkillCategoryView, SkillLineView } from "@/lib/skills/present";
import { romanRank } from "@/lib/skills/ability";
import { formDone, lineDone, passiveDone, skillDone, skillDoneWords, type Done } from "@/lib/skills/done";
import { lineTick } from "@/lib/skills/complete";
import { CheckBox, checkState } from "@/components/check-box";
import { HaveMark } from "@/components/have";
import { CLASS_MASTERY_POINTS } from "@/lib/game/class-mastery";
import type { CatalogSource } from "@/lib/catalog/schema";
import { classIcon } from "@/lib/classes";
import { CLASSES } from "@/lib/game/classes";

/** The tick for one form or one passive: at its last rank, not, or the save does not say. */
function DoneTick({ done, className }: { done: Done; className?: string }) {
  return (
    <CheckBox
      state={checkState(done)}
      title={done == null ? "No save gives its rank" : done ? "At its last rank" : "Not at its last rank"}
      // An empty box has to show on a picked (tinted) row too.
      className={[done === false ? "border-border-strong!" : "", className].filter(Boolean).join(" ")}
    />
  );
}

function RankPips({ rank, max = 4 }: { rank: number | null; max?: number }) {
  const filled = rank ?? 0;
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <span className="inline-flex items-center gap-0.5" aria-hidden>
        {Array.from({ length: max }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 w-1.5 rounded-full ${i < filled ? "bg-accent" : "bg-border-strong/70"}`}
          />
        ))}
      </span>
      <span className="tabular-nums text-xs text-fg-muted">Rank {romanRank(rank)}</span>
    </span>
  );
}

/**
 * Puts the picked skill, and the form of it being read, in the address, in
 * place and with no new step in the browser's history. Every character bar
 * reads the address (`useKeptView`), so the next character opens on it.
 */
function writePick(skill: string, form: number | null) {
  const url = new URL(window.location.href);
  url.searchParams.set("skill", skill);
  if (form == null) url.searchParams.delete("morph");
  else url.searchParams.set("morph", String(form));
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.history.replaceState(null, "", next);
  }
}

function slotToShow(ability: AbilityView, picked: number | null): AbilitySlotView | null {
  if (ability.morphs.length === 0) return null;
  if (picked != null) return ability.morphs.find((s) => s.slot === picked) ?? null;
  return ability.morphs.find((s) => s.current) ?? ability.morphs.find((s) => s.purchased) ?? ability.morphs[0];
}

function AbilityDetail({
  ability,
  lastSeen,
  slot,
  onPick,
  classMastery,
}: {
  ability: AbilityView;
  lastSeen: number | null;
  slot: number | null;
  onPick: (slot: number) => void;
  classMastery?: boolean;
}) {
  const shown = slotToShow(ability, slot);
  const name = shown?.name ?? ability.name;
  const icon = shown?.icon || ability.icon || ability.morphs.find((m) => m.icon)?.icon;
  const description = shown?.description || ability.description;
  const purchased = shown ? shown.purchased : ability.purchased;
  const rank = shown?.rank ?? ability.rank;
  const source = ability.descriptionSource;

  return (
    <div className="w-full min-w-0 rounded-lg border border-border bg-surface/60 p-4">
      <div className="flex items-start gap-3">
        <span className={purchased ? "" : "opacity-40 grayscale"}>
          <GameIcon name={name} icon={icon} size={56} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={`text-base font-medium ${purchased ? "text-fg" : "text-fg-subtle"}`}>{name}</h3>
            {ability.passive && <Badge tone="muted">Passive</Badge>}
            {ability.crafted && <Badge tone="accent">Scribing</Badge>}
            {ability.crafted && ability.scribed && <Badge tone="ok">Scribed</Badge>}
            {shown && shown.slot > 0 && purchased && !ability.crafted && <Badge tone="accent">Morph</Badge>}
            {!purchased && <Badge tone="muted">{ability.crafted ? "Not unlocked" : "Not purchased"}</Badge>}
            {ability.skillStyle && (
              <span className="inline-flex items-center gap-1 text-xs text-accent">
                <Sparkles className="h-3 w-3" /> {ability.skillStyle}
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {ability.crafted ? (
              <span className="text-xs text-fg-muted">
                {purchased ? (ability.scribed ? "Grimoire unlocked · scripts scribed" : "Grimoire unlocked") : "Grimoire not unlocked"}
              </span>
            ) : ability.passive ? (
              <>
                <span className="text-xs tabular-nums text-fg-muted">
                  Rank {ability.rank}
                  {ability.maxRank != null ? ` / ${ability.maxRank}` : ""}
                </span>
                <DoneTick done={passiveDone(ability)} />
              </>
            ) : (
              <>
                <RankPips rank={rank} />
                <DoneTick done={formDone({ rank: shown ? shown.rank : ability.rank }, ability.purchased)} />
              </>
            )}
            {!purchased && !ability.crafted && (
              <span className="text-xs text-fg-subtle">
                {classMastery ? "No Class Mastery Point spent" : "No skill point spent"}
              </span>
            )}
          </div>
        </div>
      </div>

      {description ? (
        <p className="mt-3 text-sm leading-relaxed text-fg-muted">
          <EsoText text={description} />
        </p>
      ) : (
        <p className="mt-3 text-sm text-fg-subtle">
          Tooltip not captured
          {lastSeen ? " in this snapshot" : " yet"}. Log this character out (or ReloadUI) with the addon to fill it
          from the game.
        </p>
      )}
      {source !== "unknown" && source !== "ingame" && (
        <div className="mt-2">
          <SourceBadge source={source as CatalogSource} />
        </div>
      )}

      {ability.scripts.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {ability.scripts.map((script) => (
            <span
              key={script}
              className="inline-flex items-center gap-1 rounded-md border border-accent/30 bg-accent-soft px-2 py-0.5 text-xs text-accent"
            >
              <Sparkles className="h-3 w-3" /> {script}
            </span>
          ))}
        </div>
      )}

      {ability.morphs.length > 0 && (
        <div className="mt-3 grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(11rem,1fr))]">
          {ability.morphs.map((m) => {
            const active = (shown?.slot ?? -1) === m.slot;
            return (
              <button aria-pressed={active}
                key={m.slot}
                type="button"
                onClick={() => onPick(m.slot)}
                className={`w-full rounded-lg border text-left text-xs ${
                  active ? "border-accent/60 bg-accent-soft" : "border-border bg-surface hover:border-border-strong"
                }`}
              >
                <SkillHover
                  name={m.name}
                  description={m.description}
                  source={m.descriptionSource}
                  className="flex min-w-0 items-center gap-2 px-2 py-1.5"
                >
                  {/* A form not owned is dimmed; its tick is not, so "done" reads the same on every form. */}
                  <span className={m.purchased ? "" : "opacity-60 grayscale"}>
                    <GameIcon name={m.name} icon={m.icon ?? ability.icon} size={28} />
                  </span>
                  <span className={`min-w-0 flex-1 ${m.purchased ? "" : "opacity-60"}`}>
                    <span className="block text-[10px] uppercase tracking-wider text-fg-subtle">{m.label}</span>
                    <span className={`block truncate ${m.purchased ? "text-fg" : "text-fg-subtle"}`}>{m.name}</span>
                    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <RankPips rank={m.rank} />
                      {!m.purchased && <span className="text-[10px] text-fg-subtle">Not owned</span>}
                    </span>
                  </span>
                  <DoneTick done={formDone(m, ability.purchased)} />
                </SkillHover>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`rounded-md px-3 py-1.5 text-sm transition ${
        active ? "bg-accent-soft font-medium text-accent" : "text-fg-muted hover:bg-surface-2 hover:text-fg"
      }`}
    >
      {children}
    </button>
  );
}

function classRank(name: string): number {
  const index = CLASSES.findIndex((cls) => cls.toLowerCase() === name.toLowerCase());
  return index < 0 ? 90 : index;
}

/** Class lines sit under the class that owns them. A subclass stays with its own class. */
/**
 * A line's tick: the one the page set (it knows the plan and the player's
 * choice), else the line's own skills, done in every form.
 */
function tickOf(line: SkillLineView) {
  return line.tick !== undefined ? line.tick : lineTick({ withPlan: false, rank: line.rank, cap: null, skills: lineDone(line.abilities) });
}

function lineGroups(lines: SkillLineView[], categoryName: string, characterClass?: string | null) {
  const isClass = categoryName.trim().toLowerCase() === "class";
  if (!isClass) return [{ title: null as string | null, lines }];
  const mine = (characterClass ?? "").trim().toLowerCase();
  const buckets = new Map<string, { title: string; lines: SkillLineView[] }>();
  for (const line of lines) {
    const owner = (line.owningClass || (line.subclassed ? "" : characterClass) || "").trim();
    const title = owner || (line.subclassed ? "Subclassed" : characterClass || "Class");
    const key = title.toLowerCase();
    const bucket = buckets.get(key) ?? { title, lines: [] };
    bucket.lines.push(line);
    buckets.set(key, bucket);
  }
  return [...buckets.values()].sort((a, b) => {
    const aMine = a.title.toLowerCase() === mine ? -1 : classRank(a.title);
    const bMine = b.title.toLowerCase() === mine ? -1 : classRank(b.title);
    if (aMine !== bMine) return aMine - bMine;
    return a.title.localeCompare(b.title);
  });
}

function abilityGroups(abilities: AbilityView[]) {
  const rows = abilities.map((ability, index) => ({ ability, index }));
  const groups = [
    { title: "Active", rows: rows.filter((row) => !row.ability.passive && !row.ability.crafted) },
    { title: "Passive", rows: rows.filter((row) => row.ability.passive) },
    { title: "Scribing", rows: rows.filter((row) => row.ability.crafted) },
  ].filter((group) => group.rows.length > 0);
  return groups.length > 1 ? groups : [{ title: null as string | null, rows }];
}

export function SkillBook({
  categories,
  lastSeen,
  characterClass,
  rememberKey,
  lineOnly = false,
  kept,
}: {
  categories: SkillCategoryView[];
  lastSeen: number | null;
  characterClass?: string | null;
  /** Keeps the open line when a link leaves this page and the reader comes back. */
  rememberKey?: string | null;
  /**
   * The page already chose the line (Party's rail): show only its abilities
   * and the detail, with no title, category tabs or line list.
   */
  lineOnly?: boolean;
  /**
   * With `lineOnly`: the skill and form the address names, and a sign that
   * the book should write its pick back there, so that switching character
   * carries it along (`lib/skills/pick.ts`). Left out, the pick is the
   * book's alone and starts at the line's first skill.
   */
  kept?: { skill?: string | null; form?: number | null } | null;
}) {
  const [catName, setCatName] = useState(categories[0]?.name ?? "");
  const category = categories.find((c) => c.name === catName) ?? categories[0];
  const [lineId, setLineId] = useState(category?.lines[0]?.id ?? "");
  const line: SkillLineView | undefined =
    category?.lines.find((l) => l.id === lineId) ?? category?.lines[0];
  // Where the address names a skill this line has, the book opens on it.
  const [abilityIndex, setAbilityIndex] = useState(() => Math.max(0, findPicked(line?.abilities ?? [], kept?.skill)));
  const [morphSlot, setMorphSlot] = useState<number | null>(() => {
    const at = findPicked(line?.abilities ?? [], kept?.skill);
    return at < 0 ? null : keptForm(line?.abilities[at], kept?.form);
  });
  const [restored, setRestored] = useState(!rememberKey);
  const storageKey = rememberKey && !lineOnly ? `nirnside-skillbook:${rememberKey}` : null;

  useEffect(() => {
    if (!storageKey) return;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as { cat?: string; line?: string; ability?: number; morph?: number | null };
        if (typeof saved.cat === "string") setCatName(saved.cat);
        if (typeof saved.line === "string") setLineId(saved.line);
        if (typeof saved.ability === "number") setAbilityIndex(saved.ability);
        if (saved.morph === null || typeof saved.morph === "number") setMorphSlot(saved.morph);
      }
    } catch {
      /* keep the first line */
    }
    setRestored(true);
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || !restored) return;
    sessionStorage.setItem(
      storageKey,
      JSON.stringify({ cat: catName, line: lineId, ability: abilityIndex, morph: morphSlot }),
    );
  }, [storageKey, restored, catName, lineId, abilityIndex, morphSlot]);

  if (categories.length === 0) {
    return (
      <section>
        <SectionTitle>Skills</SectionTitle>
        <Card className="px-4 py-6 text-sm text-fg-muted">No skills captured yet.</Card>
      </section>
    );
  }

  const ability = line?.abilities[Math.min(abilityIndex, Math.max(0, (line?.abilities.length ?? 1) - 1))];

  function pickCategory(name: string) {
    setCatName(name);
    const next = categories.find((c) => c.name === name);
    setLineId(next?.lines[0]?.id ?? "");
    setAbilityIndex(0);
    setMorphSlot(null);
  }

  function pickAbility(index: number) {
    setAbilityIndex(index);
    setMorphSlot(null);
    const picked = line?.abilities[index];
    if (kept && picked) writePick(pickKey(picked), null);
  }

  function pickForm(slot: number) {
    setMorphSlot(slot);
    if (kept && ability) writePick(pickKey(ability), slot);
  }

  function pickLine(id: string) {
    setLineId(id);
    setAbilityIndex(0);
    setMorphSlot(null);
  }

  return (
    <section className="w-full min-w-0">
      {lineOnly ? null : <SectionTitle>Skills</SectionTitle>}
      <Card className="w-full min-w-0 p-4">
        <div
          role="tablist"
          aria-label="Skill type"
          className={lineOnly ? "hidden" : "mb-4 flex flex-wrap gap-1 border-b border-border pb-3"}
        >
          {categories.map((c) => (
            <TabButton key={c.name} active={c.name === category?.name} onClick={() => pickCategory(c.name)}>
              {c.name}
            </TabButton>
          ))}
        </div>

        <div
          className={
            lineOnly
              ? "grid w-full min-w-0 gap-4 lg:grid-cols-[minmax(0,min(24rem,55%))_minmax(0,1fr)]"
              : "grid w-full min-w-0 min-h-[32rem] gap-4 lg:h-[42rem] lg:min-h-[42rem] lg:grid-cols-[12.5rem_19rem_minmax(0,1fr)] lg:overflow-hidden"
          }
        >
          <ul
            className={
              lineOnly ? "hidden" : "flex min-h-0 min-w-0 gap-1 overflow-x-auto lg:block lg:space-y-1 lg:overflow-y-auto lg:pr-1"
            }
            aria-label="Skill line"
          >
            {lineGroups(category?.lines ?? [], category?.name ?? "", characterClass).map((group) => (
              <li key={group.title ?? "lines"} className="min-w-[10rem] shrink-0 lg:min-w-0 lg:shrink">
                {group.title ? (
                  <div className="mb-1 flex items-center gap-1.5 px-2 pt-1 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">
                    {classIcon(group.title) ? (
                      <GameIcon name={group.title} icon={classIcon(group.title)} size={16} bare />
                    ) : null}
                    {group.title}
                  </div>
                ) : null}
                <ul className="space-y-0.5">
                  {group.lines.map((l) => {
                    const known = l.abilities.filter((a) => a.purchased).length;
                    const active = l.id === line?.id;
                    const tick = tickOf(l);
                    return (
                      <li key={l.id}>
                        <button aria-pressed={active}
                          type="button"
                          onClick={() => pickLine(l.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm ${
                            active ? "bg-accent-soft text-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg"
                          }`}
                        >
                          <span className="min-w-0 truncate">
                            {l.name}
                            {l.subclassed ? <span className="text-accent"> · subclass</span> : null}
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span className="text-xs tabular-nums text-fg-subtle">{l.rank}</span>
                            {/* The line's tick, in the way the player chose: by default its active skills done in every form. */}
                            {tick ? (
                              <HaveMark state={tick.state} have={tick.have} total={tick.total} title={tick.words} size={14} />
                            ) : (
                              <span className="inline-block w-[14px]" aria-hidden />
                            )}
                          </span>
                        </button>
                        {active && l.abilities.length > 0 && (
                          <p className="px-2.5 pb-1 text-[11px] text-fg-subtle">
                            {l.classMastery
                              ? `${known}/${CLASS_MASTERY_POINTS} Class Mastery Points · ${known}/${l.abilities.length} purchased`
                              : `${known}/${l.abilities.length} purchased`}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>

          <div className={lineOnly ? "min-w-0" : "min-h-0 min-w-0 lg:overflow-y-auto lg:pr-1"}>
            {line && line.abilities.length === 0 && (
              <p className="text-sm text-fg-muted">No abilities captured for this line.</p>
            )}
            {line && line.abilities.length > 0 && (
              <div className="space-y-3">
                {abilityGroups(line.abilities).map((group) => (
                  <section key={group.title ?? "abilities"}>
                    {group.title ? (
                      <h4 className="mb-1 px-1 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{group.title}</h4>
                    ) : null}
                    <ul className="divide-y divide-border/70 overflow-hidden rounded-lg border border-border">
                      {group.rows.map(({ ability: a, index }) => {
                        const selected = index === Math.min(abilityIndex, line.abilities.length - 1);
                        const face =
                          a.morphs.find((s) => s.current) ??
                          a.morphs.find((s) => s.purchased) ??
                          a.morphs.find((s) => (s.rank ?? 0) >= 1) ??
                          a.morphs[0];
                        const label = face?.name ?? a.name;
                        const icon = face?.icon || a.icon || a.morphs.find((m) => m.icon)?.icon;
                        const rank = face?.rank ?? a.rank;
                        const description = face?.description || a.description;
                        const descriptionSource = face?.description ? face.descriptionSource : a.descriptionSource;
                        const whole = skillDone(a);
                        return (
                          <li key={`${a.name}-${index}`}>
                            <button aria-pressed={selected}
                              type="button"
                              onClick={() => pickAbility(index)}
                              className={`w-full text-left ${selected ? "bg-accent-soft" : "hover:bg-surface-2/60"}`}
                            >
                              <SkillHover
                                name={label}
                                description={description}
                                source={descriptionSource}
                                className="flex w-full items-center gap-3 px-3 py-2"
                              >
                                <span className={a.purchased ? "" : "opacity-40 grayscale"}>
                                  <GameIcon name={label} icon={icon} size={36} />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className={`block text-sm ${lineOnly ? "" : "truncate"} ${a.purchased ? "text-fg" : "text-fg-subtle"}`}>
                                    {label}
                                  </span>
                                  <span className="text-[11px] text-fg-subtle">
                                    {a.crafted
                                      ? a.scribed
                                        ? "Scribed"
                                        : a.purchased
                                          ? "Unlocked"
                                          : "Locked"
                                      : a.passive
                                        ? "Passive"
                                        : face && face.slot > 0
                                          ? "Morph"
                                          : "Base"}
                                    {!a.purchased && !a.crafted ? " · not purchased" : ""}
                                  </span>
                                </span>
                                {a.crafted ? (
                                  <span className="text-[11px] text-fg-subtle">
                                    {a.scripts.length > 0 ? `${a.scripts.length} scripts` : ""}
                                  </span>
                                ) : a.passive ? (
                                  <span className="text-xs tabular-nums text-fg-muted">{a.rank}</span>
                                ) : (
                                  <RankPips rank={rank} />
                                )}
                                {/* The whole skill: every form of it, or the passive. */}
                                {whole ? (
                                  whole.total > 1 ? (
                                    // Wrapped: a round thing standing directly in a hover target makes the target a chip (boards.css).
                                    <span className="inline-flex shrink-0">
                                      <HaveMark state={whole.state} have={whole.done} total={whole.total} title={skillDoneWords(whole, false)} size={16} />
                                    </span>
                                  ) : (
                                    <CheckBox state={checkState(whole.forms[0])} title={skillDoneWords(whole, a.passive)} />
                                  )
                                ) : null}
                              </SkillHover>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>

          <div className={lineOnly ? "min-w-0 lg:sticky lg:top-28 lg:self-start" : "min-h-0 min-w-0 lg:overflow-y-auto"}>
            {line && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {line.href ? (
                    <Link href={line.href} className="font-medium text-fg hover:text-accent hover:underline">
                      {line.name}
                    </Link>
                  ) : (
                    <span className="font-medium text-fg">{line.name}</span>
                  )}
                  {line.subclassed && <Badge tone="accent">Subclassed</Badge>}
                  {line.classMastery && <Badge tone="accent">Class Mastery</Badge>}
                  {line.curse ? <Badge tone={line.curse.active ? "ok" : "muted"}>{line.curse.active ? "Active" : "Not active"}</Badge> : null}
                </div>
                <span className="text-xs text-fg-subtle">
                  {line.classMastery
                    ? `${line.abilities.filter((a) => a.purchased).length}/${CLASS_MASTERY_POINTS} Class Mastery Points spent`
                    : `Line rank ${line.rank}`}
                  {(() => {
                    const t = line.classMastery ? null : tickOf(line);
                    return t ? (
                      <span title={t.words} className="inline-flex items-center gap-1.5 align-middle">
                        <span aria-hidden>{" · "}</span>
                        <HaveMark state={t.state} have={t.have} total={t.total} title={t.words} size={14} />
                        <span className={t.complete ? "text-ok" : undefined}>{t.label}</span>
                      </span>
                    ) : null;
                  })()}
                </span>
              </div>
            )}

            {line?.curse && !line.curse.active ? (
              <p className="mb-3 rounded-lg border border-border bg-surface-2/60 px-3 py-2 text-xs text-fg-muted">
                {line.curse.kept ? (
                  <>
                    This character does not have the curse now. What is shown is the line as Nirnside last saw it,{" "}
                    <Ago at={line.curse.asOf} never="at an earlier save" />: the game keeps this progress for when the curse returns.
                  </>
                ) : (
                  <>This character does not have the curse now. The game keeps this progress for when it returns.</>
                )}
              </p>
            ) : null}

            {line && ability && (
              <AbilityDetail
                ability={ability}
                lastSeen={lastSeen}
                slot={morphSlot}
                onPick={pickForm}
                classMastery={line.classMastery}
              />
            )}
          </div>
        </div>
      </Card>
    </section>
  );
}
