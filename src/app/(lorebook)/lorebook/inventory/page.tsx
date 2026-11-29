import { LoreHead } from "@/components/lorebook/ui";
import { InventorySection, SECTION_TITLES } from "@/components/party/scope-sections";
import { formatNumber } from "@/lib/format";
import { account, treasury } from "@/lib/party/overview";
import { roster } from "@/lib/party/data";

export const dynamic = "force-dynamic";

/** Every bag on the account (worn, backpacks, bank, craft bag) and the wallet. */
export default async function LorebookInventory({ searchParams }: PageProps<"/lorebook/inventory">) {
  const sp = (await searchParams) as Record<string, string | string[] | undefined>;
  const a = account();
  const money = a ? treasury(a, roster()) : null;
  return (
    <div>
      <LoreHead
        title={SECTION_TITLES.inventory.title}
        lead={SECTION_TITLES.inventory.lead}
        aside={
          money ? (
            <p className="text-right text-[13px] text-fg-muted">
              Gold on the account
              <span className="block text-[20px] tabular-nums text-gold">{formatNumber(money.gold)}</span>
            </p>
          ) : null
        }
      />
      <InventorySection sp={sp} />
    </div>
  );
}
