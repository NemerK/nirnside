import { MetroCharacterBar } from "@/components/metro/character-bar";

/** Every character page: which character and its pages as tabs, then the page. */
export default async function MetroCharacterLayout({ children, params }: LayoutProps<"/metro/c/[id]">) {
  const { id } = await params;
  return (
    <>
      <MetroCharacterBar id={decodeURIComponent(id)} />
      {children}
    </>
  );
}
