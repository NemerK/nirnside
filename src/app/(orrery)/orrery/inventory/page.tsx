import { Figure, OrreryHead } from "@/components/orrery/ui";
import { InventorySection, SECTION_TITLES } from "@/components/party/scope-sections";
import { formatNumber } from "@/lib/format";
import { account, treasury } from "@/lib/party/overview";
import { roster } from "@/lib/party/data";

export const dynamic = "force-dynamic";

/** Every bag on the account and the wallet. */
export default async function OrreryInventory({ searchParams }: PageProps<"/orrery/inventory">) {
  const sp = (await searchParams) as Record<string, string | string[] | undefined>;
  const a = account();
  const money = a ? treasury(a, roster()) : null;
  return (
    <div>
      <OrreryHead title={SECTION_TITLES.inventory.title} lead={SECTION_TITLES.inventory.lead} aside={money ? <Figure label="gold on the account" value={formatNumber(money.gold)} tone="text-gold" size={30} /> : null} />
      <InventorySection sp={sp} />
    </div>
  );
}
