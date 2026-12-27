/**
 * What the Craft page (Atlas's Knowledge) shows of a character: the full
 * view of the one that is open, and a row of four tallies for everyone else.
 *
 * A character's lists are long (every recipe and plan in the game, known or
 * not), and twenty of them made the page twelve megabytes. Only the open
 * character's lists are sent; the roster beside it needs four numbers each.
 * Pure: the server makes these (`lib/party/knowledge.ts`), the board draws
 * them.
 */
import type { MotifStyle, RecipeList } from "../snapshot/schema";
import { presentMotifs, type PresentedResearch } from "./present";

export type KnowledgeTab = "research" | "motifs" | "recipes" | "plans";

export const KNOWLEDGE_TABS: readonly KnowledgeTab[] = ["research", "motifs", "recipes", "plans"];

export interface KnowledgeCharacterView {
  id: string;
  name: string;
  className: string;
  scanned: boolean;
  research: PresentedResearch;
  motifs: MotifStyle[];
  recipes: RecipeList[];
  plans: RecipeList[];
  /** Level in each craft's level passive and Recipe Quality (snapshot 0.9.48+). */
  craftLevels?: Record<string, number> | null;
  scribingCount: number;
}

export interface CellTally {
  scanned: boolean;
  known: number;
  total: number;
}

export type KnowledgeTallies = Record<KnowledgeTab, CellTally>;

/** One character in the roster beside the open one: who they are and how far along, nothing of the lists. */
export interface KnowledgeRow {
  id: string;
  name: string;
  className: string;
  scanned: boolean;
  tallies: KnowledgeTallies;
}

const UNSCANNED: CellTally = { scanned: false, known: 0, total: 0 };

export function researchTally(character: Pick<KnowledgeCharacterView, "scanned" | "research">): CellTally {
  if (!character.scanned) return UNSCANNED;
  return { scanned: true, known: character.research.known, total: character.research.total };
}

export function motifTally(character: Pick<KnowledgeCharacterView, "scanned" | "motifs">): CellTally {
  if (!character.scanned) return UNSCANNED;
  const motifs = presentMotifs(character.motifs);
  return { scanned: true, known: motifs.known, total: motifs.total };
}

export function listTally(scanned: boolean, lists: RecipeList[]): CellTally {
  if (!scanned) return UNSCANNED;
  let known = 0;
  let total = 0;
  for (const list of lists) {
    known += list.known;
    total += list.total;
  }
  return { scanned: true, known, total };
}

export function knowledgeTallies(character: KnowledgeCharacterView): KnowledgeTallies {
  return {
    research: researchTally(character),
    motifs: motifTally(character),
    recipes: listTally(character.scanned, character.recipes),
    plans: listTally(character.scanned, character.plans),
  };
}

export function knowledgeRow(character: KnowledgeCharacterView): KnowledgeRow {
  return {
    id: character.id,
    name: character.name,
    className: character.className,
    scanned: character.scanned,
    tallies: knowledgeTallies(character),
  };
}
