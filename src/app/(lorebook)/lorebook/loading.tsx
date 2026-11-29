/** Shown the instant a Lorebook link is clicked, until the page's data arrives. Still, nothing moving. */
export default function LorebookLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="lore-placeholder mb-6 h-11 w-80" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="lore-placeholder h-72 xl:col-span-7" />
        <div className="lore-placeholder h-72 xl:col-span-5" />
      </div>
    </div>
  );
}
