import { OrreryHead, Views } from "@/components/orrery/ui";
import { COLLECTION_LEAD, COLLECTION_TABS, type CollectionTab } from "@/components/party/areas";
import { CollectionBody } from "@/components/party/scope-sections";

export const dynamic = "force-dynamic";

export default async function OrreryCollections({ searchParams }: PageProps<"/orrery/collections">) {
  const sp = (await searchParams) as Record<string, string | string[] | undefined>;
  const tab: CollectionTab = COLLECTION_TABS.some((t) => t.id === sp.tab) ? (sp.tab as CollectionTab) : "sets";
  return (
    <div>
      <OrreryHead
        title="Collections"
        lead={COLLECTION_LEAD[tab]}
        aside={<Views label="Collections" views={COLLECTION_TABS.map((t) => ({ href: `/orrery/collections?tab=${t.id}`, label: t.label, on: t.id === tab }))} />}
      />
      <CollectionBody tab={tab} sp={sp} />
    </div>
  );
}
