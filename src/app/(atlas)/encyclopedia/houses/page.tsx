import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { PageFrame, PageHeader, PageScroll } from "@/components/ui";
import { GameIcon } from "@/components/game-icon";
import { SortableTable } from "@/components/sortable-table";
import { TABLE } from "@/components/companions/table-style";
import { HOUSE_LIMITS, houseTotals, type HouseLimitKey } from "@/lib/game/houses";
import { houseList } from "@/lib/party/companions";

export const dynamic = "force-dynamic";

/** Column heads short enough for a figure column; the full name is the head's title. */
const LIMIT_HEADS: Record<HouseLimitKey, string> = {
  traditional: "Furnishings",
  special: "Special",
  collectible: "Collectibles",
  specialCollectible: "Sp. coll.",
};

/**
 * Nine columns need about 1,100px. In a narrower window the class and the
 * two collectible limits step aside, so the table fits its panel instead
 * of scrolling sideways; they stay in each row's title.
 */
const WIDE = "hidden min-[1400px]:table-cell";
const WIDE_ONLY: ReadonlySet<HouseLimitKey> = new Set(["collectible", "specialCollectible"]);

const VIEWS = [
  { id: "all", label: "All" },
  { id: "owned", label: "Owned" },
  { id: "missing", label: "Not owned" },
] as const;

export default async function LibraryHousesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const view = VIEWS.find((v) => v.id === sp.show)?.id ?? "all";
  const all = houseList();
  const totals = houseTotals(all);
  const rows = all.filter((h) => (view === "owned" ? h.owned : view === "missing" ? !h.owned : true));
  return (
    <PageFrame>
      <Link href="/encyclopedia" className="mb-4 inline-flex shrink-0 items-center gap-1.5 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Encyclopedia
      </Link>
      <PageHeader
        title="Houses"
        subtitle={`${totals.owned} of ${totals.total} owned. Where each is, how the game says you get it, and how much it holds. House banks are never read.`}
        action={
          <nav aria-label="Show" className="flex gap-1 text-[13px]">
            {VIEWS.map((v) => (
              <Link
                key={v.id}
                href={v.id === "all" ? "/encyclopedia/houses" : `/encyclopedia/houses?show=${v.id}`}
                aria-current={view === v.id ? "page" : undefined}
                className={`rounded-md border px-2.5 py-1 ${view === v.id ? "border-accent/50 bg-accent-soft text-fg" : "border-border text-fg-muted hover:text-fg"}`}
              >
                {v.label}
              </Link>
            ))}
          </nav>
        }
      />
      {totals.catalogued === 0 ? (
        <p className="mb-4 shrink-0 rounded-xl border border-border bg-surface/70 px-4 py-3 text-[13px] text-fg-muted">
          {totals.total > 0 ? "Only the houses you own are listed. " : ""}
          Run <code className="rounded bg-surface-2 px-1 text-fg">/nirncatalog</code> with Catalog 0.2.14 or newer, then{" "}
          <code className="rounded bg-surface-2 px-1 text-fg">/reloadui</code>, to list every house with its source and limits.
        </p>
      ) : null}
      <PageScroll className="rounded-xl border border-border bg-surface/70">
        <SortableTable
          caption="Houses"
          {...TABLE}
          headClassName={`sticky top-0 z-10 bg-surface ${TABLE.headClassName}`}
          columns={[
            { label: "House" },
            { label: "Zone" },
            { label: "Class", title: "The game's class of house", className: WIDE, cellClassName: `${WIDE} text-fg-muted` },
            ...HOUSE_LIMITS.map((l) => ({ label: LIMIT_HEADS[l.key], title: `${l.label} it holds`, num: true, className: `text-right ${WIDE_ONLY.has(l.key) ? WIDE : ""}`, cellClassName: `text-right tabular-nums text-fg-muted ${WIDE_ONLY.has(l.key) ? WIDE : ""}` })),
            { label: "Source", title: "The game's own line on how to get it" },
            { label: "Owned" },
          ]}
          rows={rows.map((h) => ({
            key: String(h.collectibleId),
            sort: [h.name, h.zone, h.type, ...HOUSE_LIMITS.map((l) => h.limits.find((x) => x.key === l.key)?.count ?? null), h.source, h.owned ? (h.primary ? 0 : 1) : 2],
            cells: [
              <span key="n" className="flex items-center gap-2.5" title={[h.description, h.type ? `Class: ${h.type}` : null, ...h.limits.map((l) => `${l.label}: ${l.count}`)].filter(Boolean).join("\n") || undefined}>
                <GameIcon name={h.name} icon={h.icon} size={28} />
                <span className="min-w-[9rem] text-fg">{h.name}</span>
              </span>,
              <span key="z" className="text-fg-muted">{h.zone ?? "–"}</span>,
              <span key="t">{h.type ?? "–"}</span>,
              ...HOUSE_LIMITS.map((l) => <span key={l.key}>{h.limits.find((x) => x.key === l.key)?.count ?? "–"}</span>),
              <span key="s" className="block min-w-[11rem] text-fg-muted">
                {h.source ?? "–"}
                {h.achievement ? <span className="block text-[12px] text-fg-subtle">Achievement: {h.achievement}</span> : null}
              </span>,
              h.owned ? (
                <span key="o" className="inline-flex items-center gap-1 whitespace-nowrap text-fg">
                  <Check className="h-3.5 w-3.5 text-emerald-500" /> {h.primary ? "Primary" : "Owned"}
                </span>
              ) : (
                <span key="o" className="text-fg-subtle">–</span>
              ),
            ],
          }))}
        />
      </PageScroll>
    </PageFrame>
  );
}
