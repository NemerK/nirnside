"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { Character } from "@/lib/snapshot/schema";
import type { AccountWallet as AccountWalletTotals } from "@/lib/snapshot/roster";
import { CARRIED_CURRENCIES, carriedAmount, walletEntries, type CarriedKey } from "@/lib/game/currencies";
import { formatGold, formatNumber } from "@/lib/format";
import { sortRows } from "@/lib/ui/column-sort";
import { SortHeader, useSort } from "./sort-header";
import { AccountWallet } from "./account-wallet";
import { Card } from "./ui";

type WalletColumn = "name" | CarriedKey;

function walletValue(character: Character, key: WalletColumn): string | number | null {
  if (key === "name") return character.name;
  return carriedAmount(character, key);
}

const amountText = (key: CarriedKey, amount: number | null): string => (amount == null ? "–" : key === "gold" ? formatGold(amount) : formatNumber(amount));

const COLS = "grid-cols-[minmax(8rem,1.6fr)_repeat(4,minmax(5.5rem,1fr))]";

/**
 * The currencies the account keeps sit in a grid above; the ones each
 * character carries (gold, Tel Var, Alliance Points, Writ Vouchers) are a
 * table: a row per character, then the bank, then the account total, which
 * is every character's own amount plus the bank's (`accountWallet`).
 */
export function CurrencyTable({
  characters,
  wallet,
  currencies = {},
}: {
  characters: Character[];
  wallet: AccountWalletTotals;
  currencies?: Record<string, number>;
}) {
  const { sort, onSort } = useSort<WalletColumn>();
  const rows = useMemo(() => sortRows(characters, sort, walletValue), [characters, sort]);
  const unreadVouchers = wallet.writVouchers.unread;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="shrink-0">
        <AccountWallet rows={walletEntries(currencies, { accountOnly: true })} title="Account-wide" compact />
      </div>

      {wallet.gold.legacy ? (
        <Card className="px-4 py-3 text-sm text-fg-muted">
          Account gold is {formatGold(wallet.gold.total)} from the last snapshot, but wallets are not split yet. Log each
          character out (or ReloadUI) once to fill per-character gold, Tel Var, Alliance Points and Writ Vouchers.
        </Card>
      ) : (
        <div className="min-h-0 max-h-full overflow-y-auto">
          <div className="rounded-lg border border-border bg-surface">
            <div className={`sticky top-0 z-10 grid ${COLS} border-b border-border bg-surface text-xs font-medium`}>
              <div className="px-3 py-2">
                <SortHeader label="Character" column="name" sort={sort} onSort={onSort} />
              </div>
              {CARRIED_CURRENCIES.map((c) => (
                <div key={c.key} className="px-3 py-2">
                  <SortHeader label={c.key === "telVar" ? "Tel Var" : c.label} column={c.key} sort={sort} onSort={onSort} align="right" />
                </div>
              ))}
            </div>
            {rows.map((c) => (
              <div key={c.id} className={`grid ${COLS} border-b border-border/60 text-sm hover:bg-surface-2/50`}>
                <div className="min-w-0 px-3 py-1.5">
                  <Link href={`/characters/${encodeURIComponent(c.id)}`} className="block truncate text-fg hover:text-accent hover:underline">
                    {c.name}
                  </Link>
                </div>
                {CARRIED_CURRENCIES.map((cur) => {
                  const amount = carriedAmount(c, cur.key);
                  return (
                    <div
                      key={cur.key}
                      className={`px-3 py-1.5 text-right tabular-nums ${amount == null ? "text-fg-subtle" : cur.colorClass}`}
                      title={amount == null ? "Not saved yet for this character" : undefined}
                    >
                      {amountText(cur.key, amount)}
                    </div>
                  );
                })}
              </div>
            ))}
            <div className={`grid ${COLS} border-b border-border/60 text-sm`}>
              <div className="px-3 py-1.5 text-fg-muted">Bank</div>
              {CARRIED_CURRENCIES.map((cur) => {
                const amount = wallet[cur.key].bank;
                return (
                  <div
                    key={cur.key}
                    className={`px-3 py-1.5 text-right tabular-nums ${amount == null ? "text-fg-subtle" : cur.colorClass}`}
                    title={amount == null ? "The bank's amount is saved from Snapshot 0.9.53" : undefined}
                  >
                    {amountText(cur.key, amount)}
                  </div>
                );
              })}
            </div>
            <div className={`grid ${COLS} bg-surface-2/40 text-sm`}>
              <div className="px-3 py-2 font-medium text-fg">Account total</div>
              {CARRIED_CURRENCIES.map((cur) => (
                <div key={cur.key} className={`px-3 py-2 text-right font-semibold tabular-nums ${cur.colorClass}`}>
                  {amountText(cur.key, wallet[cur.key].total)}
                </div>
              ))}
            </div>
          </div>
          {unreadVouchers > 0 || wallet.writVouchers.bank == null ? (
            <p className="mt-2 text-xs text-fg-subtle">
              Each character carries its own Writ Vouchers and Alliance Points, and the bank can hold them too. A dash means that amount has
              not been saved yet: it is read at the character&apos;s next logout or /reloadui with Snapshot 0.9.53 or newer, so the total
              grows as each character logs in.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
