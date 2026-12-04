import { PageFrame, PageHeader, PageScroll } from "@/components/ui";
import { SkyshardBoard } from "@/components/skyshards/board";
import { skyshardPageData } from "@/lib/party/skyshards";
import { Ago } from "@/components/live-time";

export const dynamic = "force-dynamic";

/** Skill points for everyone. A name opens that character's own Skill points pages. */
export default async function SkillPointsPage() {
  const data = skyshardPageData();
  return (
    <PageFrame>
      <PageHeader
        title="Skill Points"
        subtitle="What each character has earned, and their skyshards, quests and dungeons. Pick a character to open theirs."
        action={data.lastSnapshot ? <span className="text-[13px] text-fg-subtle">Saved <Ago at={data.lastSnapshot} /></span> : undefined}
      />
      <PageScroll>
        <SkyshardBoard data={data} />
      </PageScroll>
    </PageFrame>
  );
}
