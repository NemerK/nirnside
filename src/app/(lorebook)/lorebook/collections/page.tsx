import { LoreHead, Views } from "@/components/lorebook/ui";
import { COLLECTION_LEAD, COLLECTION_TABS, type CollectionTab } from "@/components/party/areas";
import { CollectionBody } from "@/components/party/scope-sections";

export const dynamic = "force-dynamic";

/** What the account has collected, one view per kind. */
export default async function LorebookCollections({ searchParams }: PageProps<"/lorebook/collections">) {
  const sp = (await searchParams) as Record<string, string | string[] | undefined>;
  const tab: CollectionTab = COLLECTION_TABS.some((t) => t.id === sp.tab) ? (sp.tab as CollectionTab) : "sets";
  return (
    <div>
      <LoreHead
        title="Collections"
        lead={COLLECTION_LEAD[tab]}
        aside={
          <Views
            label="Collections"
            views={COLLECTION_TABS.map((t) => ({ href: `/lorebook/collections?tab=${t.id}`, label: t.label, on: t.id === tab }))}
          />
        }
      />
      <CollectionBody tab={tab} sp={sp} />
    </div>
  );
}
