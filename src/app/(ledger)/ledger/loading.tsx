/** Shown the instant a Ledger link is clicked, until the page's data arrives. A still placeholder, nothing moving. */
export default function LedgerLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="ledger-placeholder mb-6 h-9 w-72" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="ledger-placeholder h-72 lg:col-span-8" />
        <div className="ledger-placeholder h-72 lg:col-span-4" />
      </div>
    </div>
  );
}
