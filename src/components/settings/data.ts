import type { HealthCheck } from "@/lib/game/health";
import type { AetherMode } from "@/lib/aether/mode";
import type { MetroMode } from "@/lib/metro/mode";
import type { InkwashMode } from "@/lib/inkwash/mode";
import type { ModuleDef } from "@/lib/modules";
import type { DailyTrackable, DailyTracking } from "@/lib/party/daily-tracking";
import type { GamePlanStatus } from "@/lib/party/game-plan";
import type { Preferences } from "@/lib/prefs/list";
import type { Role } from "@/lib/roles/types";
import type { getSetupStatus } from "@/lib/setup/status";
import type { NewsItem } from "@/lib/whats-new/since";

/** Everything Settings shows, read once by the page (`app/(atlas)/setup/page.tsx`). */
export interface SettingsData {
  account: { name: string | null; characters: number };
  prefs: Preferences;
  modules: ModuleDef[];
  disabledModules: string[];
  tracking: DailyTracking;
  trackables: DailyTrackable[];
  roles: Role[];
  inkwashMode: InkwashMode;
  aetherMode: AetherMode;
  metroMode: MetroMode;
  status: ReturnType<typeof getSetupStatus>;
  health: HealthCheck[];
  plan: GamePlanStatus | null;
  /** The plan has skill-line targets, which are what the game is given. */
  planHasLines: boolean;
  /** Every "What's new" entry that ships with this version, newest first. */
  news: NewsItem[];
}
