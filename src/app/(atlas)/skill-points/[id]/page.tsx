import Link from "next/link";
import { notFound } from "next/navigation";
import { PageFrame, PageHeader, PageScroll } from "@/components/ui";
import { SkillPointsCharacter } from "@/components/skyshards/character";
import { skillPointsHref } from "@/components/skyshards/parts";
import { skillPointsFor } from "@/lib/party/skyshards";

export const dynamic = "force-dynamic";

/**
 * One character's skill points in the Atlas frame. The other looks show
 * the same thing as that character's own "Skill points" page, and their
 * shells send this address there.
 */
export default async function CharacterSkillPointsPage({ params, searchParams }: PageProps<"/skill-points/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const found = skillPointsFor(decodeURIComponent(id));
  if (!found) notFound();
  return (
    <PageFrame>
      <PageHeader
        title={found.row.name}
        subtitle="Skill points: where they came from, and what is left to get."
        action={
          <span className="flex items-center gap-4 text-[13px]">
            <Link href={`/characters/${encodeURIComponent(found.row.id)}`} className="text-fg-muted hover:text-fg">
              Open character
            </Link>
            <Link href="/skill-points" className="text-fg-muted hover:text-fg">
              All characters
            </Link>
          </span>
        }
      />
      <PageScroll>
        <SkillPointsCharacter row={found.row} listed={found.listed} sp={sp} base={skillPointsHref(found.row.id)} />
      </PageScroll>
    </PageFrame>
  );
}
