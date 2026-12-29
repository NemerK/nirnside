import { linesWithKeptCurses, readCurses } from "@/lib/game/curses";
import { keptCurses } from "@/lib/db/curses";
import { getPreferences } from "@/lib/prefs/store";
import type { LineTick } from "@/lib/skills/complete";
import { characterLineTicks, lineLastRank } from "@/lib/party/line-ticks";
import { LineTickSetting } from "@/components/skills/line-tick-setting";
import { formFromAddress } from "@/lib/skills/pick";
import { HaveMark } from "@/components/have";
import { ThresholdBar } from "@/components/targets/threshold-bar";
import { characterLineSteps } from "@/lib/party/plan";
import { stepLine, type Step } from "@/lib/goals/standing";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAccount, getCharacter } from "@/lib/db/queries";
import { getScripts, getSkillLineByName, setHref, catalogAbilityLoreFor } from "@/lib/db/catalog-queries";
import { loadSetHover } from "@/lib/catalog/hover-sets";
import { withResolvedSet } from "@/lib/catalog/set-brief";
import { hrefForMythicOrSet } from "@/lib/collections/mythic-links";
import { presentSkillBook, SKILL_CATEGORY_ORDER } from "@/lib/skills/present";
import { lineCap } from "@/lib/db/game-knowledge";
import { isClassMasteryLineName } from "@/lib/game/class-mastery";
import { briefsFromLore } from "@/lib/skills/skill-brief";
import type { Character, Wardrobe as WardrobeData } from "@/lib/snapshot/schema";
import { SkillBook } from "@/components/skill-book";
import { SkillCatalogProvider } from "@/components/skill-hover";
import { SetCatalogProvider } from "@/components/set-hover";
import { CharacterLoadout } from "@/components/character-loadout";
import { Wardrobe } from "@/components/wardrobe";
import { CharacterChampion } from "@/components/character-champion";
import { CharacterScripts, type CharacterScript } from "@/components/character-scripts";
import { KnowledgeDetail } from "@/components/knowledge-board";
import { recipeBookStamp } from "@/lib/db/catalog-queries";
import { knowledgeView } from "@/lib/party/knowledge";
import { SkillPointsCharacter } from "@/components/skyshards/character";
import { skillPointsFor } from "@/lib/party/skyshards";
import { isCharacterSection, sectionLabel } from "@/lib/party/sections";
import { Gallery } from "@/components/gallery/gallery";
import { galleryCovers, listSpace } from "@/lib/db/gallery";
import { gallerySpaces } from "@/lib/gallery/subject";

export const dynamic = "force-dynamic";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

function skillLineHref(name: string, className?: string | null): string | null {
  const row = safe(() => getSkillLineByName(name, className), null);
  return row ? `/encyclopedia/skills/${encodeURIComponent(row.entry.id)}` : null;
}

type RailLine = {
  name: string;
  category: string;
  rank: number;
  cap: number | null;
  subclassed: boolean;
  step?: Step;
  curse?: { active: boolean };
  /** Its tick, in the way the player chose (lib/skills/complete); null where it carries no mark. */
  tick: LineTick | null;
};

/** Every skill line of the character, grouped as in game: one click opens any line. */
function SkillRail({
  groups,
  selected,
  base,
  view,
  scripts,
  planTicks,
}: {
  groups: { category: string; lines: RailLine[] }[];
  selected: string | null;
  base: string;
  view: "lines" | "scribing";
  scripts: { known: number; total: number };
  /** The ticks count the plan in (Setup's `planTicks`), for the gear that sets it. */
  planTicks: boolean;
}) {
  return (
    <nav
      aria-label="Skill lines"
      className="party-module max-h-[calc(100dvh-8.5rem)] overflow-y-auto p-2 lg:sticky lg:top-[6.75rem]"
    >
      <div className="mb-2 grid grid-cols-[1fr_1fr_auto] gap-1 rounded-lg bg-surface-2/60 p-0.5 text-[12px]" role="group" aria-label="Show">
        <Link
          href={selected ? `${base}/skills?line=${encodeURIComponent(selected)}` : `${base}/skills`}
          aria-current={view === "lines" ? "page" : undefined}
          scroll={false}
          className={`whitespace-nowrap rounded-md px-1 py-1 text-center ${view === "lines" ? "bg-surface text-fg" : "text-fg-muted hover:text-fg"}`}
        >
          Skill lines
        </Link>
        <Link
          href={`${base}/skills?view=scribing`}
          aria-current={view === "scribing" ? "page" : undefined}
          scroll={false}
          className={`whitespace-nowrap rounded-md px-1 py-1 text-center ${view === "scribing" ? "bg-surface text-fg" : "text-fg-muted hover:text-fg"}`}
        >
          Scribing <span className="tabular-nums text-fg-subtle">{scripts.known}/{scripts.total}</span>
        </Link>
        <LineTickSetting planTicks={planTicks} />
      </div>
      {groups.map((g) => (
        <section key={g.category} className="mb-2">
          <h2 className="px-2 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{g.category}</h2>
          <ul>
            {g.lines.map((l) => {
              const on = view === "lines" && l.name === selected;
              const done = l.cap != null && l.rank >= l.cap;
              // A target covers this line and is not finished: show the plan on the bar.
              const plan = l.step && l.step.state !== "complete" ? l.step : null;
              const aim = plan ? (plan.next === "extra" ? plan.extra : plan.mandatory) : null;
              return (
                <li key={`${g.category}-${l.name}`}>
                  <Link
                    href={`${base}/skills?line=${encodeURIComponent(l.name)}`}
                    aria-current={on ? "page" : undefined}
                    scroll={false}
                    className={`block rounded-lg px-2 py-1 ${on ? "bg-accent-soft" : "hover:bg-surface-2"}`}
                  >
                    <span className="flex items-baseline justify-between gap-2 text-[13px]">
                      <span className={`truncate ${on ? "text-fg" : done ? "text-fg-muted" : "text-fg"}`}>
                        {l.name}
                        {l.subclassed ? <span className="ml-1 text-[11px] text-info">subclass</span> : null}
                        {l.curse ? (
                          <span className={`ml-1 text-[11px] ${l.curse.active ? "text-ok" : "text-fg-subtle"}`}>{l.curse.active ? "active" : "not active"}</span>
                        ) : null}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 self-center">
                        <span className={`text-[12px] tabular-nums ${done ? "text-ok" : plan ? "text-fg" : "text-fg-subtle"}`} title={plan ? stepLine(plan) : undefined}>
                          {l.rank}
                          {plan && aim ? <span className="text-fg-muted"> → {aim}</span> : l.cap && !done ? <span className="text-fg-subtle/70">/{l.cap}</span> : null}
                        </span>
                        {/* The line's tick, in the way the player chose: by default its active skills done in every form. */}
                        {l.tick ? (
                          <HaveMark state={l.tick.state} have={l.tick.have} total={l.tick.total} title={l.tick.words} size={14} />
                        ) : (
                          <span className="inline-block w-[14px]" aria-hidden />
                        )}
                      </span>
                    </span>
                    {plan ? (
                      <ThresholdBar step={plan} className="mb-0.5 mt-1" />
                    ) : l.cap && !done ? (
                      <span className="mt-0.5 block h-[3px] overflow-hidden rounded-full bg-meter-track" aria-hidden>
                        <span className="block h-full rounded-full bg-meter" style={{ width: `${(l.rank / l.cap) * 100}%` }} />
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}

function SkillsModule({
  c,
  cat,
  lineName,
  view,
  base,
  kept,
}: {
  c: Character;
  cat: string | undefined;
  lineName: string | undefined;
  view: "lines" | "scribing";
  base: string;
  /** The skill and form the address names, where the player keeps the pick (Setup's preference); else null. */
  kept: { skill?: string; form: number | null } | null;
}) {
  // The rail: every line, cheap (names and ranks only).
  const order = (x: string) => {
    const i = SKILL_CATEGORY_ORDER.indexOf(x as (typeof SKILL_CATEGORY_ORDER)[number]);
    return i < 0 ? 99 : i;
  };
  // A curse once seen stays: where the save no longer has its line, the last reading kept is shown.
  const curses = readCurses(c.skillLines, safe(() => keptCurses(c.id), []), c.lastSeen);
  const curseOf = (name: string) => curses.find((s) => s.line.name === name);
  const skillLines = linesWithKeptCurses(c.skillLines, curses);
  const railLines: RailLine[] = skillLines
    .filter((l) => !isClassMasteryLineName(l.name))
    .map((l) => ({
      name: l.name,
      category: l.category,
      rank: l.rank,
      cap: lineLastRank(l),
      subclassed: !!l.subclassed,
      curse: curseOf(l.name) ? { active: curseOf(l.name)!.active } : undefined,
      tick: null,
    }));
  // The plan for this character, drawn on the lines it covers.
  const capOf = (name: string) => railLines.find((l) => l.name.toLowerCase() === name.trim().toLowerCase())?.cap ?? lineCap(name);
  const steps = characterLineSteps(c, capOf);
  for (const l of railLines) l.step = steps.get(l.name.toLowerCase());
  const ticks = characterLineTicks(c, skillLines, steps);
  for (const l of railLines) l.tick = ticks.of(l.name);
  const groups = [...new Set(railLines.map((l) => l.category))]
    .sort((a, b) => order(a) - order(b))
    .map((category) => ({
      category,
      lines: railLines.filter((l) => l.category === category).sort((a, b) => Number(a.subclassed) - Number(b.subclassed)),
    }));
  const flat = groups.flatMap((g) => g.lines);
  const selected =
    flat.find((l) => l.name === lineName) ??
    (cat ? flat.find((l) => l.category === cat) : undefined) ??
    flat[0] ??
    null;

  const known = new Set(c.scribingScripts.map((s) => s.trim().toLowerCase()));
  const allScripts = safe(() => getScripts(), []);
  const scriptCount = { known: allScripts.filter((r) => known.has(r.entry.name.trim().toLowerCase())).length, total: allScripts.length };

  if (view === "scribing") {
    const scripts: CharacterScript[] = allScripts.map((row) => ({
      name: row.entry.name,
      slot: row.entry.slot,
      effect: row.entry.effect ?? "",
      known: known.has(row.entry.name.trim().toLowerCase()),
      icon: row.entry.icon,
    }));
    return (
      <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <SkillRail groups={groups} selected={null} base={base} view="scribing" scripts={scriptCount} planTicks={ticks.withPlan} />
        <div className="min-w-0">
          <CharacterScripts scripts={scripts} />
        </div>
      </div>
    );
  }

  // The detail: one category's abilities and descriptions, the one the chosen line is in.
  const chosen = selected?.category ?? null;
  const names: string[] = [];
  const snapshotSkills: { name: string; description: string }[] = [];
  const note = (name?: string | null, description?: string | null) => {
    const n = name?.trim();
    if (!n) return;
    names.push(n);
    const d = description?.trim();
    if (d) snapshotSkills.push({ name: n, description: d });
  };
  for (const line of skillLines.filter((l) => l.name === selected?.name)) {
    for (const a of line.abilities) {
      note(a.name, a.description);
      for (const m of a.morphs ?? []) note(m.name, m.description);
    }
  }
  const lore = safe(() => catalogAbilityLoreFor(names), new Map() as ReturnType<typeof catalogAbilityLoreFor>);
  const fullBook = presentSkillBook(
    skillLines.filter((l) => l.category === chosen),
    lore,
    (name) => skillLineHref(name, c.class),
    c.class,
    (name) => safe(() => getSkillLineByName(name)?.entry.className ?? null, null),
  );
  const current = fullBook.find((cg) => cg.lines.some((l) => l.name === selected?.name)) ?? fullBook[0];
  const found = current?.lines.find((l) => l.name === selected?.name) ?? current?.lines[0];
  const curse = found ? curseOf(found.name) : undefined;
  const withCurse = found && curse ? { ...found, curse: { active: curse.active, kept: curse.from === "kept", asOf: curse.asOf } } : found;
  const lineView = withCurse ? { ...withCurse, tick: ticks.of(withCurse.name) } : withCurse;
  const book = current && lineView ? [{ ...current, lines: [lineView] }] : [];

  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <SkillRail groups={groups} selected={selected?.name ?? null} base={base} view="lines" scripts={scriptCount} planTicks={ticks.withPlan} />
      <div className="min-w-0">
        {book.length === 0 ? (
          <p className="party-module px-5 py-8 text-center text-fg-muted">No skills captured yet.</p>
        ) : (
          <SkillCatalogProvider skills={briefsFromLore(names, lore, snapshotSkills)}>
            <SkillBook
              key={lineView?.id}
              categories={book}
              lastSeen={curse?.from === "kept" ? curse.asOf : c.lastSeen}
              characterClass={c.class}
              lineOnly
              kept={kept}
            />
          </SkillCatalogProvider>
        )}
      </div>
    </div>
  );
}

function presentWardrobe(wardrobe: WardrobeData | null | undefined, known: ReturnType<typeof loadSetHover>["known"]) {
  if (!wardrobe) return wardrobe;
  return {
    ...wardrobe,
    zones: wardrobe.zones.map((zone) => ({
      ...zone,
      pages: zone.pages.map((page) => ({
        ...page,
        setups: page.setups.map((setup) => ({
          ...setup,
          gear: setup.gear.map((piece) => withResolvedSet(piece, known)),
          food: setup.food?.name ? withResolvedSet(setup.food, known) : setup.food,
        })),
      })),
    })),
  };
}

function GearModule({ c }: { c: Character }) {
  const hover = loadSetHover();
  const wardrobe = presentWardrobe(c.wardrobe, hover.known);
  const mythics = safe(() => getAccount()?.mythics ?? [], []);
  const hrefForSet: Record<string, string> = {};
  for (const zone of wardrobe?.zones ?? []) {
    for (const page of zone.pages) {
      for (const setup of page.setups) {
        for (const piece of setup.gear) {
          if (!piece.setName) continue;
          const key = piece.setName.toLowerCase();
          if (hrefForSet[key]) continue;
          hrefForSet[key] = hrefForMythicOrSet(
            mythics,
            { name: piece.setName, setId: piece.setId },
            setHref({ name: piece.setName, setId: piece.setId }),
          );
        }
      }
    }
  }
  return (
    <SetCatalogProvider sets={hover.briefs}>
      <CharacterLoadout equipped={c.equipped} attributes={c.attributes} wardrobe={wardrobe} knownSets={hover.knownList} />
      <section id="setups" className="mt-10 scroll-mt-6">
        <h2 className="mb-3 font-display text-[26px] text-fg">Wizard&apos;s Wardrobe setups</h2>
        <Wardrobe wardrobe={wardrobe} hrefForSet={hrefForSet} characterName={c.name} characterId={c.id} />
      </section>
    </SetCatalogProvider>
  );
}

function CraftingModule({ c }: { c: Character }) {
  return (
    <div className="party-module p-5">
    <KnowledgeDetail
      character={knowledgeView(c)}
      recipeBookStamp={safe(() => recipeBookStamp(), null)}
    />
    </div>
  );
}

/** Where the character's skill points came from, and what is left: the ledger and its lists. */
function PointsModule({ id, sp, base }: { id: string; sp: Record<string, string | string[] | undefined>; base: string }) {
  const found = safe(() => skillPointsFor(id), null);
  if (!found) return <p className="party-module px-5 py-8 text-center text-fg-muted">Nothing read for this character yet.</p>;
  // The ledger rests under the character bar, as the skill lines do.
  return <SkillPointsCharacter row={found.row} listed={found.listed} sp={sp} base={base} stickyTop="lg:top-[6.75rem]" />;
}

export default async function CharacterModulePage({ params, searchParams }: PageProps<"/party/c/[id]/[module]">) {
  const { id, module } = await params;
  const sp = await searchParams;
  const cat = typeof sp.cat === "string" ? sp.cat : undefined;
  const lineName = typeof sp.line === "string" ? sp.line : undefined;
  const view = sp.view === "scribing" ? "scribing" : "lines";
  // The picked skill rides in the address like the line does, unless the player turned that off.
  const kept = safe(() => getPreferences().keepSkill, true)
    ? { skill: typeof sp.skill === "string" ? sp.skill : undefined, form: formFromAddress(sp.morph) }
    : null;
  // The sections are listed once, in `lib/party/sections.ts`; the tabs read the same list.
  if (!isCharacterSection(module)) notFound();
  const which = module;
  const c = safe(() => getCharacter(decodeURIComponent(id)), null);
  if (!c) notFound();
  const base = `/party/c/${encodeURIComponent(c.id)}`;

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <h1 className="sr-only">
        {c.name}: {sectionLabel(which)}
      </h1>
      {which === "gallery" ? (
        // A character's own pictures: theirs whether or not a save has been read yet.
        <div className="party-module p-5">
          <Gallery space={{ kind: "character", id: c.id, name: c.name }} initial={safe(() => listSpace("character", c.id), [])} spaces={safe(() => gallerySpaces(), [])} covers={safe(() => Object.fromEntries(galleryCovers()), {})} />
        </div>
      ) : c.lastSeen == null ? (
        <p className="party-module px-5 py-8 text-center text-fg-muted">
          {c.name} hasn&apos;t logged out with the addon yet, so there&apos;s nothing to show here.
        </p>
      ) : which === "skills" ? (
        <SkillsModule c={c} cat={cat} lineName={lineName} view={view} base={base} kept={kept} />
      ) : which === "gear" ? (
        <GearModule c={c} />
      ) : which === "champion" ? (
        <CharacterChampion champion={c.champion} championPoints={c.championPoints} />
      ) : which === "points" ? (
        <PointsModule id={c.id} sp={sp} base={`${base}/points`} />
      ) : (
        <CraftingModule c={c} />
      )}
    </div>
  );
}
