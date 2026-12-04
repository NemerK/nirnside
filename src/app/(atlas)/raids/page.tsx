import { PageFrame, PageHeader, PageScroll } from "@/components/ui";
import { AddRaidLink, RaidCalendar } from "@/components/raids/calendar";
import { isMonth } from "@/lib/game/raids";
import { raidCalendarData, weekStartHere } from "@/lib/party/raids";

export const dynamic = "force-dynamic";

/**
 * The raid calendar: the month, what is next, and whether each raid's
 * Wizard's Wardrobe setups are on the characters going. A raid opens as
 * its own page.
 */
export default async function RaidsPage({ searchParams }: PageProps<"/raids">) {
  const sp = await searchParams;
  const data = raidCalendarData();
  const month = isMonth(sp.month) ? sp.month : data.today.slice(0, 7);
  const coming = data.raids.filter((r) => r.next != null);
  const notReady = coming.filter((r) => r.state === "not-ready").length;
  return (
    <PageFrame>
      <PageHeader
        title="Raids"
        subtitle={
          coming.length === 0
            ? "Plan a raid night, and see whether each character's Wizard's Wardrobe setup is on it."
            : `${coming.length} coming up${notReady > 0 ? `, ${notReady} not ready` : ""}. Ready means every linked setup's gear is on the character.`
        }
        action={<AddRaidLink />}
      />
      <PageScroll>
        <RaidCalendar data={data} month={month} weekStart={weekStartHere()} />
      </PageScroll>
    </PageFrame>
  );
}
