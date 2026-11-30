/**
 * The wallet, as the game splits it.
 *
 * A currency is kept either by the account or by the character, and the
 * game says which: `GetCurrencyPlayerStoredLocation` (its own windows ask
 * the same, interactwindow_shared.lua). The ones a character carries can
 * also sit in the bank (`CanCurrencyBeStoredInLocation`, as the bank
 * window lists them, inventory.lua). In the live game those are gold, Tel
 * Var Stones, Alliance Points and Writ Vouchers.
 *
 * So an account's amount of a carried currency is never one number the
 * game hands over: it is every character's own amount, each as of that
 * character's last save, plus the bank's. `carriedTotals` is the one place
 * that adds them up; every page reads it.
 *
 * Snapshot 0.9.53+ saves each character's whole `wallet` and the account's
 * `bankCurrencies`. Older saves read gold, Tel Var and Alliance Points per
 * character, bank gold only, and Writ Vouchers from the account's wallet,
 * where the game keeps none (it read 0): for those saves a character's
 * vouchers are unknown, not zero.
 *
 * Keys match what the snapshot addon writes; singular leftovers from
 * older snapshots are folded in.
 */

/** `carried`: kept by each character (and the bank), so its row is a total over them. */
export type CurrencyScope = "account" | "carried" | "hidden";

export type CurrencyDef = {
  key: string;
  label: string;
  /** Tailwind text color, matching the in-game wallet tints where we can. */
  colorClass: string;
  /** Show even when the amount is 0. */
  always?: boolean;
  /** Hidden keys are stored (bankGold) but rendered in the gold table instead. */
  scope: CurrencyScope;
};

/** Account-wide currencies, in the in-game CURRENCY window order. */
export const ACCOUNT_CURRENCIES: CurrencyDef[] = [
  { key: "alliancePoints", label: "Alliance Points", colorClass: "text-emerald-400", always: true, scope: "carried" },
  { key: "archivalFortunes", label: "Archival Fortunes", colorClass: "text-amber-200", scope: "account" },
  { key: "cachesOfTomePoints", label: "Caches of Tome Points", colorClass: "text-amber-300", scope: "account" },
  { key: "crownGems", label: "Crown Gems", colorClass: "text-fuchsia-300", scope: "account" },
  { key: "crowns", label: "Crowns", colorClass: "text-yellow-200", scope: "account" },
  { key: "imperialFragments", label: "Imperial Fragments", colorClass: "text-sky-300", scope: "account" },
  { key: "outfitChangeTokens", label: "Outfit Change Tokens", colorClass: "text-lime-300", scope: "account" },
  { key: "premiumTomeTokens", label: "Premium Tome Tokens", colorClass: "text-amber-400", scope: "account" },
  { key: "seals", label: "Seals", colorClass: "text-rose-300", scope: "account" },
  { key: "tomePoints", label: "Tome Points", colorClass: "text-cyan-300", scope: "account" },
  { key: "tradeBars", label: "Trade Bars", colorClass: "text-yellow-400", scope: "account" },
  { key: "transmuteCrystals", label: "Transmute Crystals", colorClass: "text-violet-300", always: true, scope: "account" },
  { key: "undauntedKeys", label: "Undaunted Keys", colorClass: "text-fg", always: true, scope: "account" },
  { key: "writVouchers", label: "Writ Vouchers", colorClass: "text-emerald-300", always: true, scope: "carried" },
  { key: "eventTickets", label: "Event Tickets", colorClass: "text-orange-300", scope: "account" },
];

const BY_KEY = new Map(ACCOUNT_CURRENCIES.map((c) => [c.key, c]));

/**
 * Older snapshots wrote both the stable key and a singular leftover
 * (`crowns` + `crown`) because `zo_strformat("<<1>>")` singularizes names.
 */
const KEY_ALIASES: Record<string, string> = {
  alliancePoint: "alliancePoints",
  archivalFortune: "archivalFortunes",
  cacheOfTomePoints: "cachesOfTomePoints",
  crownGem: "crownGems",
  crown: "crowns",
  imperialFragment: "imperialFragments",
  outfitChangeToken: "outfitChangeTokens",
  styleStones: "outfitChangeTokens",
  styleStone: "outfitChangeTokens",
  premiumTomeToken: "premiumTomeTokens",
  seal: "seals",
  sealsOfEndeavor: "seals",
  sealOfEndeavor: "seals",
  tomePoint: "tomePoints",
  tradeBar: "tradeBars",
  transmuteCrystal: "transmuteCrystals",
  chaoticCreatia: "transmuteCrystals",
  undauntedKey: "undauntedKeys",
  writVoucher: "writVouchers",
  eventTicket: "eventTickets",
};

/** Stored on the account record but shown in the gold/Tel Var table, not the wallet grid. */
const HIDDEN_KEYS = new Set(["bankGold", "telVar", "gold"]);

export type WalletBreakdownLine = {
  name: string;
  /** Null when this character has not been snapshotted yet. */
  amount: number | null;
};

export type WalletEntry = {
  key: string;
  label: string;
  amount: number;
  colorClass: string;
  /** Per-character (or bank) amounts shown on hover. */
  breakdown?: WalletBreakdownLine[];
  /** Short note when the amount is shared, not per character. */
  sharedNote?: string;
};

function canonicalKey(key: string): string {
  if (KEY_ALIASES[key]) return KEY_ALIASES[key];
  if (BY_KEY.has(key)) return key;
  for (const def of ACCOUNT_CURRENCIES) {
    if (def.key.endsWith("s") && def.key.slice(0, -1) === key) return def.key;
  }
  return key;
}

function asAmount(raw: unknown): number {
  return typeof raw === "number" && Number.isFinite(raw) ? Math.trunc(raw) : 0;
}

/** Fold singular leftovers into the stable keys; keep the higher amount. */
export function canonicalizeCurrencies(
  currencies: Record<string, number> | null | undefined,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, raw] of Object.entries(currencies ?? {})) {
    const canon = canonicalKey(key);
    out[canon] = Math.max(out[canon] ?? 0, asAmount(raw));
  }
  return out;
}

function labelFromKey(key: string): string {
  const known = BY_KEY.get(key);
  if (known) return known.label;
  const spaced = key.replace(/([A-Z])/g, " $1").replace(/[_-]+/g, " ").trim();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : key;
}

/**
 * The currencies a character carries, in the wallet's order. Reference
 * list for labels and order; which currencies are carried is the save's
 * to say (each character's `wallet`, the account's `bankCurrencies`).
 */
export const CARRIED_CURRENCIES = [
  { key: "gold", label: "Gold", colorClass: "text-yellow-200" },
  { key: "telVar", label: "Tel Var Stones", colorClass: "text-sky-300" },
  { key: "alliancePoints", label: "Alliance Points", colorClass: "text-emerald-400" },
  { key: "writVouchers", label: "Writ Vouchers", colorClass: "text-emerald-300" },
] as const;
export type CarriedKey = (typeof CARRIED_CURRENCIES)[number]["key"];

const CARRIED_KEYS = new Set<string>(CARRIED_CURRENCIES.map((c) => c.key));
export const isCarriedCurrency = (key: string): key is CarriedKey => CARRIED_KEYS.has(key);

/** As much of a character as the wallet needs. */
export interface WalletCharacter {
  name: string;
  lastSeen?: number | null;
  gold?: number | null;
  telVar?: number | null;
  alliancePoints?: number | null;
  /** Everything the character carries, by currency key (Snapshot 0.9.53+). */
  wallet?: Record<string, number> | null;
}

/**
 * What one character carries of a currency, as of its last save. Null
 * when no save says: a character never saved, or Writ Vouchers on a save
 * older than 0.9.53, which never read them per character.
 */
export function carriedAmount(c: WalletCharacter, key: CarriedKey): number | null {
  if (!c.lastSeen) return null;
  const saved = c.wallet?.[key];
  if (typeof saved === "number" && Number.isFinite(saved)) return Math.trunc(saved);
  if (key === "writVouchers") return null;
  return asAmount(c[key]);
}

export interface CarriedTotal {
  key: CarriedKey;
  label: string;
  colorClass: string;
  /** Every character's own amount, added up. */
  wallets: number;
  /** The bank's amount; null when no save has read the bank for this currency. */
  bank: number | null;
  total: number;
  /** One line per character, largest first, then the bank. Unknown amounts are null. */
  lines: WalletBreakdownLine[];
  /** Characters whose amount no save has said yet. */
  unread: number;
  /** True when the total is an older save's single figure, not a sum over characters. */
  legacy: boolean;
}

/**
 * The account's amount of each carried currency: each character's own
 * (pass only characters that still exist), plus the bank's.
 *
 * `legacy` is what older saves stored as one account figure; it is used
 * only when no character and no bank amount is known at all.
 */
export function carriedTotals(
  characters: readonly WalletCharacter[],
  bank: Record<string, number> | null | undefined,
  legacy: Partial<Record<CarriedKey | "bankGold", number | null | undefined>> = {},
): Record<CarriedKey, CarriedTotal> {
  const out = {} as Record<CarriedKey, CarriedTotal>;
  for (const def of CARRIED_CURRENCIES) {
    const amounts = characters.map((c) => ({ name: c.name, amount: carriedAmount(c, def.key) }));
    const wallets = amounts.reduce((sum, a) => sum + (a.amount ?? 0), 0);
    const savedBank = bank?.[def.key];
    const bankAmount =
      typeof savedBank === "number" ? Math.trunc(savedBank) : def.key === "gold" && legacy.bankGold != null ? asAmount(legacy.bankGold) : null;
    const known = amounts.some((a) => a.amount != null && a.amount > 0) || (bankAmount ?? 0) > 0;
    const legacyTotal = asAmount(legacy[def.key]);
    const useLegacy = !known && legacyTotal > 0;
    const lines: WalletBreakdownLine[] = [...amounts].sort((a, b) => (b.amount ?? -1) - (a.amount ?? -1) || a.name.localeCompare(b.name));
    if (bankAmount != null) lines.push({ name: "Bank", amount: bankAmount });
    out[def.key] = {
      key: def.key,
      label: def.label,
      colorClass: def.colorClass,
      wallets,
      bank: bankAmount,
      total: useLegacy ? legacyTotal : wallets + (bankAmount ?? 0),
      lines,
      unread: amounts.filter((a) => a.amount == null).length,
      legacy: useLegacy,
    };
  }
  return out;
}

/** A wallet record with the carried currencies set to their totals, for anything that lists every currency. */
export function withCarriedTotals(
  currencies: Record<string, number> | null | undefined,
  totals: Record<CarriedKey, CarriedTotal>,
): Record<string, number> {
  const out = canonicalizeCurrencies(currencies);
  for (const def of CARRIED_CURRENCIES) out[def.key] = totals[def.key].total;
  return out;
}

/**
 * Account wallet rows for Home and Inventory. Known currencies keep in-game
 * order; anything extra the live patch wrote is appended. Zero amounts hide
 * unless the currency is always-shown or `includeZero` is set.
 */
export function walletEntries(
  currencies: Record<string, number> | null | undefined,
  opts?: { includeZero?: boolean; accountOnly?: boolean },
): WalletEntry[] {
  const src = canonicalizeCurrencies(currencies);
  const includeZero = opts?.includeZero === true;
  const seen = new Set<string>();
  const out: WalletEntry[] = [];

  for (const def of ACCOUNT_CURRENCIES) {
    if (def.scope === "hidden") continue;
    seen.add(def.key);
    // Beside a per-character table the carried ones are already there.
    if (def.scope === "carried" && opts?.accountOnly) continue;
    const amount = asAmount(src[def.key]);
    if (amount === 0 && !def.always && !includeZero) continue;
    out.push({ key: def.key, label: def.label, amount, colorClass: def.colorClass });
  }

  for (const [key, raw] of Object.entries(src)) {
    if (seen.has(key) || HIDDEN_KEYS.has(key)) continue;
    const amount = asAmount(raw);
    if (amount === 0 && !includeZero) continue;
    out.push({
      key,
      label: labelFromKey(key),
      amount,
      colorClass: "text-fg",
    });
  }

  return out;
}
