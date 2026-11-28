/** Shown the instant an Orrery link is clicked. Still glass, nothing moving. */
export default function OrreryLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="orrery-placeholder mb-6 h-11 w-80" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="orrery-placeholder h-80 xl:col-span-6" />
        <div className="orrery-placeholder h-80 xl:col-span-6" />
      </div>
    </div>
  );
}
