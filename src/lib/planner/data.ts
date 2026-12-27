import "server-only";
import { rememberData, remembered } from "../db";
import { getCharacters, getCharactersFull } from "../db/queries";
import { liveCharacters } from "../snapshot/roster";
import { listRoles, listAssignments } from "../db/roles";
import { getSkillLines, getScripts, getSkills } from "../db/catalog-queries";
import { isExcludedSkillLine } from "../game/vengeance";
import {
  goalAppliesTo,
  goalProgress,
  mergeLineMeta,
  mergeSkillLineChoices,
  notPurchased,
  progressLabel,
  summarizeGoal,
  toGoalSubject,
} from "../goals/progress";
import type { Goal, GoalIndexes } from "../goals/types";
import type { GoalCardView, GoalMarkView, GoalRowItem } from "../goals/views";
import { CLASSES } from "../game/classes";
import { plannerAbilityIcon, plannerLineIcon, plannerScriptIcon } from "../icons/planner-icons";
import { baseAndMorphsFromSlots, omitAbilitiesListedAsMorphs, plannerLineKey, type PlannerAbilityRow } from "./skill-groups";
export type { PlannerAbilityRow };
import { lineCap } from "../db/game-knowledge";
import type { AbilityMeta, GoalSubject, LineMeta, SkillLineChoice } from "../goals/types";

/**
 * Everything the planner (and the Home targets board) needs, assembled once:
 * full-character goal subjects, catalog + snapshot line/ability metadata for
 * class-validity guards, and the composer's pick lists. Catalog and snapshots
 * are merged name-by-name so a partial in-game scan upgrades a target's guard
 * data without dropping anything.
 */

export interface PlannerLineChoice {
  name: string;
  category: string;
  className: string | null;
  /** Live rank cap for this line, when known (most are 50; guild/PvP/curse lines cap lower). */
  maxRank: number | null;
  /** ESO texture path, or null when no confirmed art exists for this line. */
  icon: string | null;
}

export interface PlannerAbilityChoice {
  name: string;
  lineName: string;
  className: string | null;
  icon: string | null;
}

export interface GoalIndexArrays {
  lineIndex: [string, LineMeta][];
  abilityIndex: [string, AbilityMeta][];
}

export interface PlannerData extends GoalIndexArrays {
  subjects: GoalSubject[];
  roles: { id: string; name: string }[];
  classes: string[];
  lines: PlannerLineChoice[];
  scripts: { name: string; slot: string; icon: string | null }[];
  abilities: PlannerAbilityChoice[];
  abilityRows: PlannerAbilityRow[];
}

function isClassCategory(category: string): boolean {
  return category.trim().toLowerCase() === "class";
}

function collectLineAbilityData(live: ReturnType<typeof getCharactersFull>) {
  const catalogLines = safe(getSkillLines) ?? [];
  const lineMeta = new Map<string, LineMeta>();
  const lines: PlannerLineChoice[] = [];
  const catalogLineIcons = new Map<string, string>();
  for (const { entry } of catalogLines) {
    if (isExcludedSkillLine(entry)) continue;
    const key = entry.name.trim().toLowerCase();
    if (!key) continue;
    const meta: LineMeta = { category: entry.category, className: entry.className ?? null };
    lineMeta.set(key, mergeLineMeta(lineMeta.get(key), meta));
    const choice: PlannerLineChoice = {
      name: entry.name,
      category: entry.category,
      className: entry.className ?? null,
      maxRank: lineCap(entry.name) ?? entry.maxRank,
      icon: null,
    };
    lines.push(choice);
    const scanned = entry.icon?.trim();
    if (scanned) catalogLineIcons.set(plannerLineKey(choice), scanned);
  }
  for (const c of live) {
    for (const line of c.skillLines) {
      if (isExcludedSkillLine(line)) continue;
      const key = line.name.trim().toLowerCase();
      if (!key || lineMeta.has(key)) continue;
      const meta: LineMeta = {
        category: line.category || "Skill",
        className: isClassCategory(line.category) ? c.class : null,
      };
      lineMeta.set(key, meta);
      lines.push({
        name: line.name,
        category: meta.category,
        className: meta.className,
        maxRank: lineCap(line.name),
        icon: null,
      });
    }
  }

  const abilityMeta = new Map<string, AbilityMeta>();
  const abilities: PlannerAbilityChoice[] = [];
  const abilityRows: PlannerAbilityRow[] = [];
  const claimedAbility = new Set<string>();
  function claimAbility(lineName: string, className: string | null, name: string) {
    claimedAbility.add(`${plannerLineKey({ name: lineName, className })}::${name.trim().toLowerCase()}`);
  }
  function alreadyClaimed(lineName: string, className: string | null, name: string) {
    return claimedAbility.has(`${plannerLineKey({ name: lineName, className })}::${name.trim().toLowerCase()}`);
  }
  const lineNameById = new Map(
    catalogLines.filter(({ entry }) => !isExcludedSkillLine(entry)).map(({ entry }) => [entry.id, entry]),
  );
  function rememberAbility(name: string, meta: AbilityMeta, icon: string | null) {
    const key = name.trim().toLowerCase();
    if (!key) return;
    const prev = abilityMeta.get(key);
    if (!prev) {
      abilityMeta.set(key, meta);
      abilities.push({ name, lineName: meta.lineName, className: meta.className, icon });
      return;
    }
    // A later snapshot can fill a passive cap the catalog doesn't carry.
    if (prev.maxRank == null && meta.maxRank != null) prev.maxRank = meta.maxRank;
    if (!prev.passive && meta.passive) prev.passive = true;
    if (!prev.crafted && meta.crafted) prev.crafted = true;
    if (icon) {
      const row = abilities.find((ability) => ability.name.trim().toLowerCase() === key);
      if (row && !row.icon) row.icon = icon;
    }
  }
  const catalogSkills = safe(getSkills) ?? [];
  const morphNamesByLineId = new Map<string, Set<string>>();
  for (const { entry } of catalogSkills) {
    const line = lineNameById.get(entry.lineId);
    if (!line || isExcludedSkillLine(line)) continue;
    let names = morphNamesByLineId.get(line.id);
    if (!names) {
      names = new Set();
      morphNamesByLineId.set(line.id, names);
    }
    for (const morph of entry.morphs) {
      const name = morph.name.trim().toLowerCase();
      if (morph.isMorph && name && name !== entry.name.trim().toLowerCase()) names.add(name);
    }
  }
  for (const { entry } of catalogSkills) {
    const line = lineNameById.get(entry.lineId);
    if (!line || isExcludedSkillLine(line)) continue;
    const shared = {
      lineName: line.name,
      category: line.category,
      className: line.className ?? null,
    };
    const morphNames = entry.morphs.map((m) => m.name);
    rememberAbility(
      entry.name,
      { ...shared, passive: entry.type === "passive", crafted: false, maxRank: null },
      plannerAbilityIcon({
        name: entry.name,
        morphNames,
        catalogIcon: entry.icon,
        lineName: line.name,
        className: line.className,
      }),
    );
    const morphSlots = entry.morphs
      .filter(
        (m) =>
          m.isMorph &&
          m.name.trim() &&
          m.name.trim().toLowerCase() !== entry.name.trim().toLowerCase(),
      )
      .slice(0, 2)
      .map((m) => m.name);
    for (const m of entry.morphs) {
      rememberAbility(
        m.name,
        { ...shared, passive: false, crafted: false, maxRank: null },
        plannerAbilityIcon({
          name: m.name,
          catalogIcon: m.icon ?? entry.icon,
          lineName: line.name,
          className: line.className,
        }),
      );
    }
    // A scan can file the selected morph as its own skill beside the base.
    const listedAsMorph =
      entry.type !== "passive" && morphNamesByLineId.get(line.id)?.has(entry.name.trim().toLowerCase()) === true;
    if (!listedAsMorph) {
      abilityRows.push({
        lineName: line.name,
        className: line.className ?? null,
        passive: entry.type === "passive",
        base: { name: entry.name, icon: null },
        morphs: entry.type === "passive" ? [] : morphSlots.map((name) => ({ name, icon: null })),
      });
      claimAbility(line.name, line.className ?? null, entry.name);
      for (const name of morphSlots) claimAbility(line.name, line.className ?? null, name);
    }
  }
  for (const c of live) {
    for (const line of c.skillLines) {
      if (isExcludedSkillLine(line)) continue;
      const shared = {
        lineName: line.name,
        category: line.category || "Skill",
        className: isClassCategory(line.category) ? c.class : null,
      };
      for (const ability of line.abilities) {
        const slots = ability.morphs ?? [];
        const slotNames = new Set(
          slots.map((m) => m.name?.trim().toLowerCase()).filter((n): n is string => !!n),
        );
        // A morphed ability's headline name is the current morph, not a passive.
        const headlineIsSlot = slotNames.has(ability.name.trim().toLowerCase());
        const passive = ability.passive === true && !headlineIsSlot;
        const slotNamesList = slots.map((m) => m.name);
        rememberAbility(
          ability.name,
          {
            ...shared,
            passive,
            crafted: ability.crafted === true,
            maxRank: passive ? (ability.maxRank ?? null) : null,
          },
          plannerAbilityIcon({
            name: ability.name,
            morphNames: slotNamesList,
            lineName: line.name,
            className: shared.className,
          }),
        );
        for (const m of slots) {
          if (!m.name) continue;
          rememberAbility(
            m.name,
            { ...shared, passive: false, crafted: false, maxRank: null },
            plannerAbilityIcon({
              name: m.name,
              lineName: line.name,
              className: shared.className,
            }),
          );
        }
        const shaped = passive
          ? { base: ability.name.trim(), morphs: [] as string[] }
          : baseAndMorphsFromSlots(ability.name, slots);
        const known = [shaped.base, ...shaped.morphs].some((name) => alreadyClaimed(line.name, shared.className, name));
        if (!known && shaped.base) {
          abilityRows.push({
            lineName: line.name,
            className: shared.className,
            passive,
            base: { name: shaped.base, icon: null },
            morphs: shaped.morphs.map((name) => ({ name, icon: null })),
          });
          claimAbility(line.name, shared.className, shaped.base);
          for (const name of shaped.morphs) claimAbility(line.name, shared.className, name);
        } else if (shaped.base && slots.some((slot) => slot.slot === 0)) {
          // The catalog row was titled with the selected morph. Slot 0 is the base.
          const lineKey = line.name.trim().toLowerCase();
          const baseKey = shaped.base.trim().toLowerCase();
          const idx = abilityRows.findIndex((row) => {
            if (row.passive || row.lineName.trim().toLowerCase() !== lineKey) return false;
            if (row.base.name.trim().toLowerCase() === baseKey) return false;
            const titledWithOurMorph = shaped.morphs.some((name) => name.trim().toLowerCase() === row.base.name.trim().toLowerCase());
            if (!titledWithOurMorph) return false;
            const first = row.morphs[0]?.name.trim().toLowerCase() ?? "";
            return row.morphs.length === 0 || first === baseKey;
          });
          if (idx >= 0) {
            abilityRows[idx] = {
              lineName: line.name,
              className: shared.className,
              passive: false,
              base: { name: shaped.base, icon: null },
              morphs: shaped.morphs.map((name) => ({ name, icon: null })),
            };
            claimAbility(line.name, shared.className, shaped.base);
            for (const name of shaped.morphs) claimAbility(line.name, shared.className, name);
          }
        }
      }
    }
  }

  const keptRows = omitAbilitiesListedAsMorphs(abilityRows);
  abilityRows.splice(0, abilityRows.length, ...keptRows);

  const iconByName = new Map(abilities.map((ability) => [ability.name.trim().toLowerCase(), ability.icon]));
  for (const row of abilityRows) {
    row.base.icon = iconByName.get(row.base.name.trim().toLowerCase()) ?? null;
    for (const morph of row.morphs) morph.icon = iconByName.get(morph.name.trim().toLowerCase()) ?? null;
  }

  const abilityFace = new Map<string, string>();
  for (const ability of abilities) {
    if (!ability.icon) continue;
    const key = plannerLineKey({ name: ability.lineName, className: ability.className });
    if (!abilityFace.has(key)) abilityFace.set(key, ability.icon);
  }
  for (const line of lines) {
    const key = plannerLineKey(line);
    line.icon = plannerLineIcon({
      name: line.name,
      className: line.className,
      catalogIcon: catalogLineIcons.get(key) ?? null,
      abilityIcon: abilityFace.get(key) ?? null,
    });
  }

  return {
    lines: lines.sort(
      (a, b) =>
        Number(isClassCategory(a.category) ? 1 : 0) - Number(isClassCategory(b.category) ? 1 : 0) ||
        (a.category ?? "").localeCompare(b.category ?? "") ||
        a.name.localeCompare(b.name),
    ),
    abilities,
    abilityRows,
    lineIndex: [...lineMeta.entries()] as [string, LineMeta][],
    abilityIndex: [...abilityMeta.entries()] as [string, AbilityMeta][],
  };
}

function liveFull() {
  return liveCharacters(safe(getCharactersFull) ?? []);
}

/**
 * Every line and ability the catalog and the saves name. Read from those two
 * alone, so it is kept through a change of targets or roles (`rememberData`):
 * it is the heaviest thing the Planner works out.
 */
function lineAbilityData() {
  return rememberData("planner:lineAbilityData", () => collectLineAbilityData(liveFull()));
}

/** Line + ability metadata only, for pages that show per-character progress. */
export const buildGoalIndexes = remembered("planner:buildGoalIndexes", function buildGoalIndexes(): GoalIndexArrays {
  const { lineIndex, abilityIndex } = lineAbilityData();
  return { lineIndex, abilityIndex };
});

function toMark(
  progress: ReturnType<typeof goalProgress>,
  goal: Goal,
): GoalMarkView {
  return {
    state: progress.state,
    label: progressLabel(progress, {
      targetRank: goal.targetRank,
      extraRank: goal.extraRank,
      domain: goal.domain,
    }),
    reason: progress.state === "notapplicable" ? progress.reason : undefined,
    ...markRanks(progress, goal),
    ...(notPurchased(progress, goal) ? { notPurchased: true } : {}),
  };
}

/** The numbers behind a mark, for compact cells: current rank and the next rank asked for. */
export function markRanks(
  progress: ReturnType<typeof goalProgress>,
  goal: Pick<Goal, "domain" | "targetRank" | "extraRank">,
): { rank?: number; need?: number; into?: number } {
  if (progress.state !== "done" && progress.state !== "short") return {};
  if (progress.state === "short" && progress.rankUnknown) return {};
  const rank = progress.rank;
  if (goal.domain !== "skillline") return progress.targetRank != null ? { rank, need: progress.targetRank } : { rank };
  const mandatory = goal.targetRank ?? 0;
  const extra = goal.extraRank ?? 0;
  const need = mandatory > 0 && rank < mandatory ? mandatory : Math.max(mandatory, extra);
  const into = progress.into != null ? { into: progress.into } : {};
  return need > 0 ? { rank, need, ...into } : { rank, ...into };
}

/**
 * Precompute every goal's matrix on the server. The client receives compact
 * rows only — never the account's full skill/ability data.
 */
export function goalCardsForClient(
  goals: Goal[],
  data: PlannerData,
  hrefFor?: (goal: Goal) => string | undefined,
): GoalCardView[] {
  const indexes: GoalIndexes = {
    lines: new Map(data.lineIndex),
    abilities: new Map(data.abilityIndex),
  };
  return goals.map((goal) => {
    const summary = summarizeGoal(goal, data.subjects, indexes);
    return {
      goal,
      done: summary.done,
      total: summary.total,
      unknown: summary.unknown,
      notApplicable: summary.notApplicable,
      rows: summary.rows
        .filter((r) => r.progress.state !== "notapplicable")
        .map((r) => ({
          id: r.character.id,
          name: r.character.name,
          mark: toMark(r.progress, goal),
        })),
      href: hrefFor?.(goal),
    };
  });
}

/** The goals that apply to one character, precomputed with their marks. */
export function characterGoalRows(
  goals: Goal[],
  subject: GoalSubject,
  indexes: GoalIndexArrays,
  hrefFor?: (goal: Goal) => string | undefined,
): GoalRowItem[] {
  const built: GoalIndexes = {
    lines: new Map(indexes.lineIndex),
    abilities: new Map(indexes.abilityIndex),
  };
  return goals
    .filter((g) => goalAppliesTo(g, subject))
    .flatMap((goal) => {
      const mark = toMark(goalProgress(goal, subject, built), goal);
      // A mandatory Nightblade ability is not a Dragonknight target.
      if (mark.state === "notapplicable") return [];
      return [
        {
          goal,
          mark,
          deletable: goal.scope === "character",
          href: hrefFor?.(goal),
        },
      ];
    });
}

/** Catalog lines plus any names already on the account (in-game snapshot wins for extras). */
export const skillLineChoices = remembered("planner:skillLineChoices", function skillLineChoices(): SkillLineChoice[] {
  let catalog: SkillLineChoice[] = [];
  try {
    catalog = getSkillLines()
      .filter(({ entry }) => !isExcludedSkillLine(entry))
      .map(({ entry }) => ({
        name: entry.name,
        category: entry.category,
        maxRank: lineCap(entry.name) ?? entry.maxRank,
      }));
  } catch {
    catalog = [];
  }
  const fromChars: SkillLineChoice[] = [];
  try {
    for (const c of getCharacters()) {
      for (const l of c.skillLines) {
        if (isExcludedSkillLine(l)) continue;
        fromChars.push({ name: l.name, category: l.category, maxRank: lineCap(l.name) });
      }
    }
  } catch {
    // no roster yet
  }
  return mergeSkillLineChoices(catalog, fromChars);
});

export const loadPlannerData = remembered("planner:loadPlannerData", function loadPlannerData(): PlannerData {
  const live = liveFull();
  const assignments = safe(listAssignments) ?? {};
  const roleRows = safe(listRoles) ?? [];

  const subjects = live.map((c) =>
    toGoalSubject(
      c,
      (assignments[c.id] ?? []).filter((id) => typeof id === "string"),
      true,
    ),
  );

  const { lines, abilities, abilityRows, lineIndex, abilityIndex } = lineAbilityData();
  const scripts = (safe(getScripts) ?? []).map(({ entry }) => ({
    name: entry.name,
    slot: entry.slot,
    icon: plannerScriptIcon(entry.name, entry.icon),
  }));

  return {
    subjects,
    roles: roleRows.map((r) => ({ id: r.id, name: r.name })),
    classes: [...CLASSES],
    lines,
    scripts,
    abilities,
    abilityRows,
    lineIndex,
    abilityIndex,
  };
});

function safe<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}
