/** Shown the instant a Inkwash link is clicked, until the page's data arrives. Still: nothing shimmers. */
export default function InkwashLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="inkwash-placeholder mb-5 h-9 w-72 rounded-[10px]" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="inkwash-placeholder h-40 rounded-[14px]" />
        ))}
      </div>
    </div>
  );
}
