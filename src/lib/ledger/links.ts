/** Ledger's link rule (see lib/looks.ts): other looks' addresses open the Ledger page for the same thing. */
import { lookHref } from "@/lib/looks";

export const LEDGER_ROOT = "/ledger";
export const toLedgerHref = lookHref(LEDGER_ROOT);
