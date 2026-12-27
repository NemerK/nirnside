import { PageHead } from "@/components/party/page-head";
import { Empty } from "@/components/party/module";
import { SECTION_TITLES } from "@/components/party/scope-sections";
import { PartyKnowledge } from "@/components/party/knowledge-view";
import type { KnowledgeTab } from "@/components/knowledge-board";
import { getCharactersFull } from "@/lib/db/queries";
import { recipeBookStamp } from "@/lib/db/catalog-queries";
import { liveCharacters } from "@/lib/snapshot/roster";
import { applyRosterOrder, getRosterOrder } from "@/lib/roster/order";
import { summarizeAccountKnowledge } from "@/lib/knowledge/present";
import { knowledgeRows, knowledgeView } from "@/lib/party/knowledge";

export const dynamic = "force-dynamic";

const TABS = new Set<KnowledgeTab>(["research", "motifs", "recipes", "plans"]);

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Characters: Craft. What each character has learned (as Atlas shows it). */
export default async function Page({ searchParams }: PageProps<"/party/knowledge">) {
  const sp = (await searchParams) as Record<string, string | string[] | undefined>;
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

  const characters = applyRosterOrder(
    liveCharacters(safe(() => getCharactersFull(), [])),
    safe(() => getRosterOrder(), []),
  );
  const summary = summarizeAccountKnowledge(characters);
  const totals = [
    { label: "Research", done: summary.researchKnown, total: summary.researchTotal },
    { label: "Motifs", done: summary.motifKnown, total: summary.motifTotal },
    { label: "Recipes", done: summary.recipeKnown, total: summary.recipeTotal },
    { label: "Plans", done: summary.planKnown, total: summary.planTotal },
  ];
  const tab = str(sp.tab);
  // One character's lists go to the page: the one the address names, else the first with a scan.
  const rows = knowledgeRows(characters);
  const openId = rows.find((r) => r.id === str(sp.char))?.id ?? rows.find((r) => r.scanned)?.id ?? rows[0]?.id;
  const open = characters.find((c) => c.id === openId);

  return (
    <div className="mx-auto w-full max-w-[1400px]">
      <PageHead title="Craft" lead={SECTION_TITLES.crafting.lead} />
      <div className="mb-4 flex flex-wrap items-end justify-end gap-4">
        <dl className="mb-4 flex flex-wrap gap-x-6 gap-y-2" aria-label="Account totals">
          {totals.map((t) => (
            <div key={t.label} className="min-w-[7rem]">
              <dt className="text-[12px] text-fg-subtle">{t.label}, account</dt>
              <dd className="text-[15px] tabular-nums text-fg">
                {t.total > 0 ? `${t.done.toLocaleString()} / ${t.total.toLocaleString()}` : "—"}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      {characters.length === 0 ? (
        <Empty>This fills in after a logout with the addon on.</Empty>
      ) : (
        <PartyKnowledge
          characters={rows}
          open={open ? knowledgeView(open) : null}
          recipeBookStamp={safe(() => recipeBookStamp(), null)}
          initialTab={tab && TABS.has(tab as KnowledgeTab) ? (tab as KnowledgeTab) : undefined}
        />
      )}
    </div>
  );
}
