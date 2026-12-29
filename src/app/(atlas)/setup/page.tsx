import { cookies } from "next/headers";
import { SettingsSpace } from "@/components/settings/space";
import type { SettingsData } from "@/components/settings/data";
import { getSetupStatus } from "@/lib/setup/status";
import { getDisabledModules, TOGGLEABLE_MODULES } from "@/lib/modules";
import { dataHealth } from "@/lib/db/health";
import { getPreferences } from "@/lib/prefs/store";
import { readNews } from "@/lib/whats-new/read";
import { DEFAULT_PREFERENCES } from "@/lib/prefs/list";
import { getDailyTracking } from "@/lib/db/daily-tracking";
import { DAILY_TRACKABLES } from "@/lib/party/daily-tracking";
import { listRoles } from "@/lib/db/roles";
import { listGoals } from "@/lib/db/goals";
import { getAccount, getCharacters } from "@/lib/db/queries";
import { gamePlanStatus } from "@/lib/party/game-plan";
import { AETHER_MODE_COOKIE, aetherMode } from "@/lib/aether/mode";
import { METRO_MODE_COOKIE, metroMode } from "@/lib/metro/mode";
import { INKWASH_MODE_COOKIE, inkwashMode } from "@/lib/inkwash/mode";
import { settingCategory } from "@/lib/settings/catalog";

export const dynamic = "force-dynamic";

/** A read that must not stop Settings from opening: Settings is where a broken install gets mended. */
function safe<T>(read: () => T, otherwise: T): T {
  try {
    return read();
  } catch {
    return otherwise;
  }
}

/**
 * Settings: one page for every look (each look re-exports it in its own
 * frame, and Settings then takes the whole window in that look's colours;
 * `components/settings/space.tsx`). Everything it shows is read here once.
 * `?s=` names the category to open on.
 */
export default async function SetupPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const data: SettingsData = {
    account: {
      name: safe(() => getAccount()?.displayName ?? null, null),
      characters: safe(() => getCharacters().length, 0),
    },
    prefs: safe(() => getPreferences(), DEFAULT_PREFERENCES),
    news: safe(() => readNews(), []),
    modules: TOGGLEABLE_MODULES,
    disabledModules: safe(() => getDisabledModules(), []),
    tracking: safe(() => getDailyTracking(), { account: null, characters: {} }),
    trackables: DAILY_TRACKABLES,
    roles: safe(() => listRoles(), []),
    inkwashMode: inkwashMode((await cookies()).get(INKWASH_MODE_COOKIE)?.value),
    aetherMode: aetherMode((await cookies()).get(AETHER_MODE_COOKIE)?.value),
    metroMode: metroMode((await cookies()).get(METRO_MODE_COOKIE)?.value),
    status: getSetupStatus(),
    health: safe(() => dataHealth(), []),
    plan: safe(() => gamePlanStatus(), null),
    planHasLines: safe(() => listGoals().some((g) => g.domain === "skillline"), false),
  };

  // With nothing read from the game yet, Settings opens where that is mended; otherwise on its first category.
  const source = data.status.dataSource;
  const connected = !!source && source.ok && source.kind !== "sample";

  return <SettingsSpace data={data} initial={params.s ? settingCategory(params.s) : connected ? settingCategory(undefined) : "game"} />;
}
