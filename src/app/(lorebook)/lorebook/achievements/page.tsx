import { LoreHead } from "@/components/lorebook/ui";
import { AchievementsSection, SECTION_TITLES } from "@/components/party/scope-sections";

export const dynamic = "force-dynamic";

/** The account's content checklists. */
export default function LorebookAchievements() {
  return (
    <div>
      <LoreHead title="Achievements" lead={SECTION_TITLES.achievements.lead} />
      <AchievementsSection />
    </div>
  );
}
