import { PageFrame, PageHeader, PageScroll } from "@/components/ui";
import { SkyshardBoard } from "@/components/skyshards/board";
import { skyshardPageData } from "@/lib/party/skyshards";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SkillPointsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const data = skyshardPageData();
  return (
    <PageFrame>
      <PageHeader
        title="Skill Points"
        subtitle={
          data.listed
            ? `Skyshards: ${data.total} in ${data.zones} zones, a skill point for every ${data.perPoint}. Which each character has absorbed, and the game's hint to the rest.`
            : "Skyshards for every character: which are absorbed, and the game's hint to the rest."
        }
        action={data.lastSnapshot ? <span className="text-[13px] text-fg-subtle">Saved {timeAgo(data.lastSnapshot)}</span> : undefined}
      />
      <PageScroll>
        <SkyshardBoard data={data} sp={sp} />
      </PageScroll>
    </PageFrame>
  );
}
