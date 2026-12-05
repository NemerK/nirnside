/** Re-mounted on every Inkwash navigation: the new page settles in with one short fade. */
export default function InkwashTemplate({ children }: { children: React.ReactNode }) {
  return <div className="inkwash-enter">{children}</div>;
}
