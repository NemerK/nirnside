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
            ? `What each character has earned and where it came from: the game's own total, ${data.total} skyshards in ${data.zones} zones (a point for every ${data.perPoint}), the quests that reward a point, and every group and public dungeon.`
            : "What each character has earned and where it came from: skyshards, quests and the game's own total."
        }
        action={data.lastSnapshot ? <span className="text-[13px] text-fg-subtle">Saved {timeAgo(data.lastSnapshot)}</span> : undefined}
      />
      <PageScroll>
        <SkyshardBoard data={data} sp={sp} />
      </PageScroll>
    </PageFrame>
  );
}
