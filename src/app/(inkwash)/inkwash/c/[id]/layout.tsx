import { InkwashCharacterBar } from "@/components/inkwash/character-bar";

/** Every character page: which character and its pages as tabs, then the page. */
export default async function InkwashCharacterLayout({ children, params }: LayoutProps<"/inkwash/c/[id]">) {
  const { id } = await params;
  return (
    <>
      <InkwashCharacterBar id={decodeURIComponent(id)} />
      {children}
    </>
  );
}
