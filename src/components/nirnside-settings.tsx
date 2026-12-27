import Link from "next/link";
import { Settings2 } from "lucide-react";

/**
 * Atlas's way into Settings. It used to open a window of its own, with the
 * sections and the pictures in it a second time; Settings is now the one
 * place for all of that (`components/settings/`), and this is a link to it.
 */
export function NirnsideSettings({ compact }: { /** In the sidebar's foot a quiet icon; elsewhere a labelled button. */ compact?: boolean }) {
  return (
    <Link
      href="/setup"
      aria-label="Settings"
      title="Settings: the look, the sections, your choices, the game's data"
      className={
        compact
          ? "inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-fg-muted transition hover:border-accent/50 hover:text-accent"
          : "inline-flex w-full items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-fg-muted transition hover:border-accent/50 hover:text-accent"
      }
    >
      <Settings2 className="h-4 w-4 shrink-0" />
      {!compact && <span>Settings</span>}
    </Link>
  );
}
