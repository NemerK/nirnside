import { PageHead } from "@/components/party/page-head";
import { SubTabs } from "@/components/party/sub-tabs";
import { COLLECTION_LEAD, COLLECTION_TABS, type CollectionTab } from "@/components/party/areas";
import { CollectionBody } from "@/components/party/scope-sections";

export const dynamic = "force-dynamic";

/** Account: what the account has collected, one tab per kind. */
export default async function CollectionsPage({ searchParams }: PageProps<"/party/collections">) {
  const sp = (await searchParams) as Record<string, string | string[] | undefined>;
  const tab: CollectionTab = COLLECTION_TABS.some((t) => t.id === sp.tab) ? (sp.tab as CollectionTab) : "sets";
  return (
    <div className="mx-auto w-full max-w-[1400px]">
      <PageHead title="Collections" lead={COLLECTION_LEAD[tab]} />
      <SubTabs
        label="Collections"
        tabs={COLLECTION_TABS.map((t) => ({ href: `/party/collections?tab=${t.id}`, label: t.label, on: t.id === tab }))}
      />
      <CollectionBody tab={tab} sp={sp} />
    </div>
  );
}
