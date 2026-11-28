import { LedgerHead } from "@/components/ledger/ui";
import { AchievementsSection, SECTION_TITLES } from "@/components/party/scope-sections";

export const dynamic = "force-dynamic";

/** The account's content checklists. */
export default function LedgerAchievements() {
  return (
    <div>
      <LedgerHead title="Achievements" lead={SECTION_TITLES.achievements.lead} />
      <AchievementsSection />
    </div>
  );
}
