import { PageFrame, PageHeader, PageScroll } from "@/components/ui";
import { CollectiblesSection } from "@/components/collectibles/section";
import { COLLECTION_LEAD } from "@/components/party/areas";

export const dynamic = "force-dynamic";

export default async function CollectiblesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return (
    <PageFrame>
      <PageHeader title="Collectibles" subtitle={COLLECTION_LEAD.collectibles} />
      <PageScroll>
        <CollectiblesSection sp={sp} />
      </PageScroll>
    </PageFrame>
  );
}
