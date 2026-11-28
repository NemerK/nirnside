/**
 * Ledger's navigation: Party's sections and module switches, shown as a top
 * bar of sections with a second row for the pages inside the active one.
 * Derived from PARTY_NAV so the two looks never disagree on what exists.
 */
import { PARTY_NAV, navItemVisible, type PartyNavItem } from "@/components/party/areas";
import { toLedgerHref } from "@/lib/ledger/links";

export interface LedgerSection {
  label: string;
  items: PartyNavItem[];
}

const RELABEL: Record<string, string> = { home: "Overview" };

export const LEDGER_NAV: LedgerSection[] = PARTY_NAV.filter((g) => g.label !== "System").map((g) => ({
  label: g.label === "Overview" ? "Overview" : g.label,
  items: g.items.map((i) => ({
    ...i,
    label: RELABEL[i.id] ?? i.label,
    href: toLedgerHref(i.href),
    match: i.match.map((m) => toLedgerHref(m)),
  })),
}));

/** Setup sits on the right of the bar, apart from the sections. */
export const LEDGER_SETUP: PartyNavItem = {
  id: "setup",
  label: "Setup",
  href: "/ledger/setup",
  icon: "settings",
  match: ["/ledger/setup"],
  permanent: true,
};

export function ledgerItemActive(item: PartyNavItem, pathname: string): boolean {
  // "/ledger" itself lights only Overview, as "/party" does in Party.
  return item.match.some((m) =>
    m === "/ledger" ? pathname === "/ledger" : m.endsWith("/") ? pathname.startsWith(m) : pathname === m || pathname.startsWith(`${m}/`),
  );
}

export { navItemVisible };
