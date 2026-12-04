import { PageFrame, PageHeader, PageScroll } from "@/components/ui";
import { CompanionsBoard } from "@/components/companions/board";
import { companionPageData } from "@/lib/party/companions";
import { Ago } from "@/components/live-time";

export const dynamic = "force-dynamic";

export default function CompanionsPage() {
  const data = companionPageData();
  const owned = data.guide.companions.filter((c) => c.owned).length;
  return (
    <PageFrame>
      <PageHeader
        title="Companions"
        subtitle={`${owned} of ${data.guide.companions.length} recruited. What the account shares, and what is each character's own.`}
        action={data.lastSnapshot ? <span className="text-[13px] text-fg-subtle">Saved <Ago at={data.lastSnapshot} /></span> : undefined}
      />
      <PageScroll>
        <CompanionsBoard data={data} />
      </PageScroll>
    </PageFrame>
  );
}
