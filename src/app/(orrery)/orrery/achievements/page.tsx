import { OrreryHead } from "@/components/orrery/ui";
import { AchievementsSection, SECTION_TITLES } from "@/components/party/scope-sections";

export const dynamic = "force-dynamic";

export default function OrreryAchievements() {
  return (
    <div>
      <OrreryHead title="Achievements" lead={SECTION_TITLES.achievements.lead} />
      <AchievementsSection />
    </div>
  );
}
