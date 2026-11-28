/**
 * Orrery's one rule for links, like Party's and Ledger's: an address from
 * another look opens the Orrery page for the same thing. Orrery keeps
 * Party's address layout under /orrery.
 */
import { toPartyHref } from "@/lib/party/links";

export const ORRERY_ROOT = "/orrery";

export function toOrreryHref(href: string): string {
  if (href === ORRERY_ROOT || href.startsWith(`${ORRERY_ROOT}/`) || href.startsWith(`${ORRERY_ROOT}?`)) return href;
  const party = toPartyHref(href);
  if (party === "/party" || party.startsWith("/party/") || party.startsWith("/party?") || party.startsWith("/party#")) {
    return `${ORRERY_ROOT}${party.slice("/party".length)}`;
  }
  return href;
}
