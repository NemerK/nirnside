import { PulsarCharacterBar } from "@/components/pulsar/character-bar";

/** Every character page: which character and its pages as tabs, then the page. */
export default async function PulsarCharacterLayout({ children, params }: LayoutProps<"/pulsar/c/[id]">) {
  const { id } = await params;
  return (
    <>
      <PulsarCharacterBar id={decodeURIComponent(id)} />
      {children}
    </>
  );
}
