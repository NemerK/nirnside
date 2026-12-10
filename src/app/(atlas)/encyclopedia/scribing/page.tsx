import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getGrimoires, getScripts } from "@/lib/db/catalog-queries";
import { scribes } from "@/lib/db/overlay";
import { knownBySomeone, scribeIndex } from "@/lib/game/scribing";
import { getCatalogMeta } from "@/lib/catalog/import";
import { PageFrame, PageHeader } from "@/components/ui";
import { SourceBadge } from "@/components/source-badge";
import { CatalogScanCallout } from "@/components/catalog-scan-callout";
import { ScribingMatrix, type GrimoireLite, type ScriptLite } from "@/components/scribing-matrix";
import type { CatalogSource } from "@/lib/catalog/schema";

export const dynamic = "force-dynamic";

export default async function ScribingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const who = (await searchParams).who;
  const meta = safe(() => getCatalogMeta());
  const book: ScriptLite[] = (safe(() => getScripts()) ?? []).map(({ entry }) => ({
    id: entry.id,
    name: entry.name,
    effect: entry.effect,
    slot: entry.slot,
    icon: entry.icon,
  }));
  const scriptMap = new Map(book.map((s) => [s.id, s]));
  const resolve = (ids: string[]) => ids.map((id) => scriptMap.get(id)).filter((x): x is ScriptLite => !!x);

  const grimoires: GrimoireLite[] = (safe(() => getGrimoires()) ?? []).map(({ entry }) => ({
    id: entry.id,
    name: entry.name,
    skillLine: entry.skillLine,
    description: entry.description,
    icon: entry.icon,
    focus: resolve(entry.focusScripts),
    signature: resolve(entry.signatureScripts),
    affix: resolve(entry.affixScripts),
  }));

  // Scribing is each character's own (game/scribing.ts): the page is told who knows what.
  const roster = safe(() => scribes()) ?? [];
  const saved = roster.length > 0;
  const knownInBook = knownBySomeone(scribeIndex(roster), book.map((b) => b.name));
  const picked = typeof who === "string" && roster.some((r) => r.id === who) ? who : "";

  return (
    <PageFrame>
      <Link href="/encyclopedia" className="mb-4 inline-flex shrink-0 items-center gap-1.5 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Encyclopedia
      </Link>
      <PageHeader
        title="Scribing"
        subtitle={`${
          saved && book.length > 0 ? `${knownInBook} of ${book.length} scripts are known by at least one of your ${roster.length === 1 ? "characters" : `${roster.length} characters`}. ` : ""
        }Each character learns their own scripts and buys their own grimoires, so pick a character to see theirs. A combination counts only for a character who has the grimoire and all three scripts.`}
        action={meta ? <SourceBadge source={meta.source as CatalogSource} /> : undefined}
      />
      <CatalogScanCallout source={meta?.source as CatalogSource | undefined} />
      {grimoires.length === 0 ? (
        <p className="text-sm text-fg-muted">No grimoires in the catalog yet.</p>
      ) : (
        <ScribingMatrix grimoires={grimoires} scribes={roster} book={book} initialWho={picked} />
      )}
    </PageFrame>
  );
}

function safe<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}
