import { AetherCharacterBar } from "@/components/aether/character-bar";

/** Every character page: which character and its pages as tabs, then the page. */
export default async function AetherCharacterLayout({ children, params }: LayoutProps<"/aether/c/[id]">) {
  const { id } = await params;
  return (
    <>
      <AetherCharacterBar id={decodeURIComponent(id)} />
      {children}
    </>
  );
}
