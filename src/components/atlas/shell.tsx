"use client";

import { useCrosshair } from "@/components/crosshair";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Backpack,
  BookOpen,
  CalendarDays,
  Handshake,
  CalendarClock,
  Diamond,
  Gem,
  FolderCog,
  Home,
  Layers,
  Library,
  ListChecks,
  Menu,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { ATLAS_NAV, atlasItemVisible } from "@/lib/ia";
import { ActivityReturn } from "../activity-return";
import { NirnsideMark } from "../nirnside-mark";
import { NirnsideSettings } from "../nirnside-settings";
import { ThemeToggle } from "../theme-toggle";
import { Ago } from "@/components/live-time";

const ICONS: Record<string, LucideIcon> = {
  home: Home,
  inventory: Backpack,
  collections: Layers,
  achievements: Trophy,
  dailies: CalendarDays,
  companions: Handshake,
  "skill-points": Diamond,
  collectibles: Gem,
  characters: Users,
  knowledge: BookOpen,
  encyclopedia: Library,
  planner: ListChecks,
  raids: CalendarClock,
  setup: FolderCog,
};

function AtlasWordmark() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <NirnsideMark small className="h-8 w-8 shrink-0" />
      <span className="text-base font-semibold tracking-tight text-fg">
        Nirn<span className="text-accent">side</span>
      </span>
    </Link>
  );
}

function AtlasNav({ hiddenModules, onNavigate }: { hiddenModules?: string[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const hidden = new Set(hiddenModules ?? []);

  return (
    <nav aria-label="Main" className="flex flex-col gap-5">
      {ATLAS_NAV.map((group) => {
        const items = group.items.filter((item) => atlasItemVisible(item, hidden));
        if (items.length === 0) return null;
        return (
          <div key={`${group.id}-${group.label}`}>
            <p className="mb-1 px-3 text-xs font-medium text-fg-subtle">{group.label}</p>
            <div className="flex flex-col gap-0.5">
              {items.map((item) => {
                const Icon = ICONS[item.id] ?? Layers;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.blurb}
                    aria-current={active ? "page" : undefined}
                    onClick={onNavigate}
                    className={`group flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
                      active
                        ? "bg-accent-soft text-accent"
                        : "text-fg-muted hover:bg-surface-2 hover:text-fg"
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? "text-accent" : "text-fg-subtle group-hover:text-fg"}`} />
                    <span className="font-medium">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export interface ShellAccount {
  displayName: string;
  region: string;
  esoPlus: boolean;
  lastSnapshot: number;
}

export function AtlasShell({
  account,
  hiddenModules,
  children,
}: {
  account: ShellAccount | null;
  hiddenModules?: string[];
  children: React.ReactNode;
}) {
  useCrosshair();
  const [open, setOpen] = useState(false);
  return (
    <div className="atlas-shell app-bg flex h-full flex-col overflow-hidden md:flex-row">
      <aside className="atlas-rail hidden h-full w-64 shrink-0 flex-col overflow-y-auto border-r border-border bg-bg-elev/80 p-4 md:flex">
        <div className="mb-8 px-1">
          <AtlasWordmark />
        </div>
        <AtlasNav hiddenModules={hiddenModules} />
        <div className="mt-auto space-y-3 px-1 pt-6">
          <a
            href="/party"
            className="block rounded-md border border-accent/40 bg-accent-soft px-3 py-2 text-xs font-medium text-accent hover:bg-accent hover:text-accent-fg"
          >
            Try the new Party look
          </a>
          <a
            href="/orrery"
            className="block rounded-md border border-border px-3 py-2 text-xs font-medium text-fg-muted hover:border-border-strong hover:text-fg"
          >
            Try the Orrery look
          </a>
          <a
            href="/lorebook"
            className="block rounded-md border border-border px-3 py-2 text-xs font-medium text-fg-muted hover:border-border-strong hover:text-fg"
          >
            Try the Lorebook look
          </a>
          <a
            href="/inkwash"
            className="block rounded-md border border-border px-3 py-2 text-xs font-medium text-fg-muted hover:border-border-strong hover:text-fg"
          >
            Try the Inkwash look
          </a>
          <a
            href="/aether"
            className="block rounded-md border border-border px-3 py-2 text-xs font-medium text-fg-muted hover:border-border-strong hover:text-fg"
          >
            Try the Aether look
          </a>
          <div className="flex items-center justify-between gap-2">
            <ThemeToggle />
            <NirnsideSettings compact />
          </div>
          <p className="text-[11px] leading-relaxed text-fg-subtle">
            Local &amp; private. Grouped by account, character, catalog, and plans.
          </p>
        </div>
      </aside>

      <div className="flex shrink-0 items-center justify-between border-b border-border bg-bg-elev/80 px-4 py-3 md:hidden">
        <AtlasWordmark />
        <button
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle menu"
          className="rounded-md border border-border p-2 text-fg-muted"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="shrink-0 overflow-y-auto border-b border-border bg-bg-elev p-4 md:hidden">
          <AtlasNav hiddenModules={hiddenModules} onNavigate={() => setOpen(false)} />
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <ThemeToggle />
              <NirnsideSettings />
            </div>
          </div>
        </div>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="atlas-topbar hidden shrink-0 items-center justify-between border-b border-border px-8 py-3.5 md:flex">
          <div className="flex min-w-0 items-center gap-3 text-sm">
            {account ? (
              <>
                <span className="truncate font-medium text-fg">{account.displayName}</span>
                <span className="rounded border border-border px-1.5 py-0.5 text-[11px] uppercase tracking-wide text-fg-muted">
                  {account.region}
                </span>
                {account.esoPlus && (
                  <span className="rounded border border-accent/40 bg-accent-soft px-1.5 py-0.5 text-[11px] text-accent">
                    ESO+
                  </span>
                )}
              </>
            ) : (
              <span className="text-fg-muted">No account imported yet</span>
            )}
          </div>
          {account && (
            <div className="flex items-center gap-2 text-xs text-fg-subtle">
              <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden />
              Snapshot <Ago at={account.lastSnapshot} />
            </div>
          )}
        </header>
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden px-5 py-6 md:px-8 md:py-8">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
            <ActivityReturn />
            <div data-arrive className="contents">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
