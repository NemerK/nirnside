import { PageFrame, PageHeader, PageScroll } from "@/components/ui";
import { CompanionsBoard } from "@/components/companions/board";
import { companionPageData } from "@/lib/party/companions";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CompanionsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const picked = Number(Array.isArray(sp.c) ? sp.c[0] : sp.c);
  const data = companionPageData();
  const owned = data.guide.companions.filter((c) => c.owned).length;
  return (
    <PageFrame>
      <PageHeader
        title="Companions"
        subtitle={`${owned} of ${data.guide.companions.length} recruited. What the account shares, and what is each character's own.`}
        action={data.lastSnapshot ? <span className="text-[13px] text-fg-subtle">Saved {timeAgo(data.lastSnapshot)}</span> : undefined}
      />
      <PageScroll>
        <CompanionsBoard data={data} selectedId={Number.isFinite(picked) && picked > 0 ? picked : null} />
      </PageScroll>
    </PageFrame>
  );
}
