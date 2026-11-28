/** The looks, and where each one starts. Every look's switcher lists these. */
export const LOOKS = [
  { id: "orrery", label: "Orrery", href: "/orrery", blurb: "The night sky: your account in motion" },
  { id: "ledger", label: "Ledger", href: "/ledger", blurb: "Calm and tabular; follows Windows light and dark" },
  { id: "party", label: "Party", href: "/party", blurb: "Character first, night plum" },
  { id: "atlas", label: "Atlas", href: "/", blurb: "The original look" },
] as const;
export type LookId = (typeof LOOKS)[number]["id"];
