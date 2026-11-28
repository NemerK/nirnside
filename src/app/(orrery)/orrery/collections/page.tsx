import { OrreryHead, Views } from "@/components/orrery/ui";
import { COLLECTION_TABS, type CollectionTab } from "@/components/party/areas";
import { HousesSection, SetsSection, StylesSection } from "@/components/party/scope-sections";

export const dynamic = "force-dynamic";

const LEAD: Record<CollectionTab, string> = {
  sets: "Set pieces and mythics collected on the account.",
  styles: "Outfit styles unlocked, as the game's Collections tree lists them.",
  houses: "Houses this account owns. House banks are never collected.",
};

export default async function OrreryCollections({ searchParams }: PageProps<"/orrery/collections">) {
  const sp = (await searchParams) as Record<string, string | string[] | undefined>;
  const tab: CollectionTab = COLLECTION_TABS.some((t) => t.id === sp.tab) ? (sp.tab as CollectionTab) : "sets";
  return (
    <div>
      <OrreryHead
        title="Collections"
        lead={LEAD[tab]}
        aside={<Views label="Collections" views={COLLECTION_TABS.map((t) => ({ href: `/orrery/collections?tab=${t.id}`, label: t.label, on: t.id === tab }))} />}
      />
      {tab === "sets" ? <SetsSection sp={sp} /> : tab === "styles" ? <StylesSection sp={sp} /> : <HousesSection />}
    </div>
  );
}
