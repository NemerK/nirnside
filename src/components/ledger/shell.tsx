"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { Search, Settings } from "lucide-react";
import { timeAgo } from "@/lib/format";
import { toLedgerHref } from "@/lib/ledger/links";
import { LookMenu, useLookLinks, useSearchKeys } from "@/components/look-links";
import { CommandPalette } from "@/components/party/command-palette";
import type { PartyAccount, PartyLink, PartyMember } from "@/components/party/types";
import { LEDGER_NAV, LEDGER_SETUP, ledgerItemActive, navItemVisible } from "./nav";

const MembersContext = createContext<PartyMember[]>([]);

/** The roster, read once by the Ledger layout, for the character pages' list. */
export function useLedgerMembers(): PartyMember[] {
  return useContext(MembersContext);
}

export function LedgerShell({
  account,
  members,
  disabled,
  children,
}: {
  account: PartyAccount | null;
  members: PartyMember[];
  /** Modules switched off in Setup. */
  disabled: string[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [palette, setPalette] = useState(false);
  const off = useMemo(() => new Set(disabled), [disabled]);

  const togglePalette = useCallback(() => setPalette((v) => !v), []);
  const openPalette = useCallback(() => setPalette(true), []);
  useSearchKeys(togglePalette, openPalette);

  useLookLinks(toLedgerHref);

  const sections = useMemo(
    () => LEDGER_NAV.map((s) => ({ ...s, items: s.items.filter((i) => navItemVisible(i, off)) })).filter((s) => s.items.length > 0),
    [off],
  );
  const current = sections.find((s) => s.items.some((i) => ledgerItemActive(i, pathname)));
  const pages = useMemo<PartyLink[]>(
    () => [
      ...sections.flatMap((s) => s.items.map((i) => ({ id: i.id, label: i.label, href: i.href, blurb: s.label }))),
      { id: LEDGER_SETUP.id, label: LEDGER_SETUP.label, href: LEDGER_SETUP.href, blurb: "System" },
    ],
    [sections],
  );
  const setupOn = ledgerItemActive(LEDGER_SETUP, pathname);

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-bg-elev/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-6 px-4 md:px-8">
          <Link href="/ledger" className="flex shrink-0 items-baseline gap-2" title="Overview">
            <span className="font-display text-[19px] text-fg">Nirnside</span>
          </Link>
          <nav aria-label="Sections" className="-mx-1 flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
            {sections.map((s) => {
              const on = s === current;
              return (
                <Link
                  key={s.label}
                  href={s.items[0].href}
                  aria-current={on ? "true" : undefined}
                  className={`shrink-0 rounded-md px-3 py-1.5 text-[14px] transition-colors ${
                    on ? "bg-accent-soft text-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg"
                  }`}
                >
                  {s.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setPalette(true)}
              title="Search (Ctrl K)"
              className="flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1 text-[13px] text-fg-subtle hover:border-border-strong hover:text-fg-muted"
            >
              <Search className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded border border-border px-1 text-[11px] md:inline">Ctrl K</kbd>
            </button>
            <LookMenu current="ledger" />
            <Link
              href={LEDGER_SETUP.href}
              aria-current={setupOn ? "page" : undefined}
              title="Setup"
              className={`rounded-md p-1.5 ${setupOn ? "bg-accent-soft text-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg"}`}
            >
              <Settings className="h-4 w-4" aria-hidden />
              <span className="sr-only">Setup</span>
            </Link>
          </div>
        </div>
        {current && current.items.length > 1 ? (
          <nav aria-label={current.label} className="mx-auto flex max-w-[1440px] gap-5 overflow-x-auto px-4 md:px-8">
            {current.items.map((i) => {
              const on = ledgerItemActive(i, pathname);
              return (
                <Link
                  key={i.id}
                  href={i.href}
                  aria-current={on ? "page" : undefined}
                  className={`-mb-px shrink-0 border-b-2 pb-2 pt-0.5 text-[13.5px] ${
                    on ? "border-accent text-fg" : "border-transparent text-fg-muted hover:text-fg"
                  }`}
                >
                  {i.label}
                </Link>
              );
            })}
          </nav>
        ) : null}
      </header>

      <MembersContext.Provider value={members}>
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-16 pt-6 md:px-8">{children}</main>
      </MembersContext.Provider>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px] text-fg-subtle md:px-8">
          <span>
            {account ? (
              <>
                {account.displayName} · {account.region}
                {account.esoPlus ? " · ESO Plus" : ""} · last save {timeAgo(account.lastSnapshot)}
              </>
            ) : (
              "No account read yet"
            )}
          </span>
          <span>Local and private: nothing leaves this computer.</span>
        </div>
      </footer>

      <CommandPalette
        open={palette}
        onClose={() => setPalette(false)}
        pages={pages}
        characters={members}
        toHref={toLedgerHref}
      />
    </div>
  );
}
