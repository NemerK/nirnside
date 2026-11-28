import { LedgerHead } from "@/components/ledger/ui";
import { DailiesSection, SECTION_TITLES } from "@/components/party/scope-sections";

export const dynamic = "force-dynamic";

/** Every character's dailies since the last reset, as of each one's last save. */
export default function LedgerDailies() {
  return (
    <div>
      <LedgerHead title="Dailies" lead={SECTION_TITLES.dailies.lead} />
      <DailiesSection />
    </div>
  );
}
