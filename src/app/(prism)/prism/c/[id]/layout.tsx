import { PrismStage } from "@/components/prism/stage";

/** Every character page: the stage (who this is, under their class and role) on its card, the character's pages as tabs, then the page. */
export default async function PrismCharacterLayout({ children, params }: LayoutProps<"/prism/c/[id]">) {
  const { id } = await params;
  return <PrismStage id={decodeURIComponent(id)}>{children}</PrismStage>;
}
