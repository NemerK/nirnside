import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SetLibrary, type SetTile } from "@/components/library/set-library";
import { PageFrame, PageHeader } from "@/components/ui";
import { getCatalogMeta } from "@/lib/catalog/import";
import { CatalogScanCallout } from "@/components/catalog-scan-callout";
import { SourceBadge } from "@/components/source-badge";
import { librarySets } from "@/lib/party/library";
import { fromGame, type CatalogSource } from "@/lib/catalog/schema";

export const dynamic = "force-dynamic";

export default async function SetsPage({ searchParams }: PageProps<"/encyclopedia/sets">) {
  const sp = await searchParams;
  const initialSearch = typeof sp.search === "string" ? sp.search : "";

  const sets: SetTile[] = safe(() => librarySets(), []).map(({ source, ...s }) => ({ ...s, unverified: !fromGame(source) }));
  const source = safe(() => getCatalogMeta()?.source as CatalogSource | undefined, undefined);
  const inCollection = sets.filter((s) => s.state !== "unknown");
  const complete = inCollection.filter((s) => s.state === "all").length;

  return (
    <PageFrame>
      <Link href="/encyclopedia" className="mb-4 inline-flex shrink-0 items-center gap-1.5 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Encyclopedia
      </Link>
      <PageHeader
        title="Item Sets"
        subtitle={
          inCollection.length > 0
            ? `${complete} of ${inCollection.length} sets complete in your set collection. Grouped as the game groups them; a check is a complete set, a ring is how far along it is.`
            : "Every set in the catalog. What you have collected shows here after a logout with the addon on."
        }
        action={source ? <SourceBadge source={source} /> : undefined}
      />
      <CatalogScanCallout source={source} />
      <SetLibrary sets={sets} initialSearch={initialSearch} />
    </PageFrame>
  );
}

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}
