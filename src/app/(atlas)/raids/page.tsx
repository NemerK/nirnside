import { RaidCalendar } from "@/components/raids/calendar";
import { isMonth } from "@/lib/game/raids";
import { raidCalendarData, weekStartHere } from "@/lib/party/raids";

export const dynamic = "force-dynamic";

/**
 * The calendar of raids and dungeons: the month, what is next, and
 * whether the Wizard's Wardrobe page linked to each run is on its
 * character. Adding, changing and opening a run happen in a window over
 * the calendar.
 */
export default async function RaidsPage({ searchParams }: PageProps<"/raids">) {
  const sp = await searchParams;
  const data = raidCalendarData();
  const month = isMonth(sp.month) ? sp.month : data.today.slice(0, 7);
  return <RaidCalendar data={data} month={month} weekStart={weekStartHere()} />;
}
