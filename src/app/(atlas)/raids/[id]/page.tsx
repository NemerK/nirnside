import { notFound } from "next/navigation";
import { RaidEditor } from "@/components/raids/editor";
import { isDay, localNow, type RaidPlan } from "@/lib/game/raids";
import { raidCharacters, raidPageData } from "@/lib/party/raids";

export const dynamic = "force-dynamic";

/**
 * One raid's own page; `/raids/new` is a raid not on the calendar yet
 * (`?day=` starts it on that day).
 */
export default async function RaidPage({ params, searchParams }: PageProps<"/raids/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const today = localNow().day;
  const draft: RaidPlan = { title: "", day: isDay(sp.day) ? sp.day : today, time: "20:00", repeat: "none", note: "", seats: [] };
  if (id === "new") return <RaidEditor raid={null} draft={draft} characters={raidCharacters()} />;
  const found = raidPageData(decodeURIComponent(id));
  if (!found) notFound();
  return <RaidEditor key={found.reading.raid.id} raid={found.reading.raid} draft={draft} characters={found.characters} />;
}
