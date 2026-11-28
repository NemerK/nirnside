import { OrreryHead } from "@/components/orrery/ui";
import { DailiesSection, SECTION_TITLES } from "@/components/party/scope-sections";

export const dynamic = "force-dynamic";

export default function OrreryDailies() {
  return (
    <div>
      <OrreryHead title="Dailies" lead={SECTION_TITLES.dailies.lead} />
      <DailiesSection />
    </div>
  );
}
