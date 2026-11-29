/**
 * The Library is the one place you read as a book, so its pages are
 * parchment set in the stone (`.lore-parchment` re-scopes the tokens).
 */
export default function LorebookLibraryLayout({ children }: { children: React.ReactNode }) {
  return <div className="lore-parchment px-5 py-5 md:px-7">{children}</div>;
}
