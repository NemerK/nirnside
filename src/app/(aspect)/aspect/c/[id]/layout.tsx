import { AspectStage } from "@/components/aspect/character-bar";

/** Every character page: the stage (who this is, under their class and role), the character's pages as tabs, then the page. */
export default async function AspectCharacterLayout({ children, params }: LayoutProps<"/aspect/c/[id]">) {
  const { id } = await params;
  return <AspectStage id={decodeURIComponent(id)}>{children}</AspectStage>;
}
