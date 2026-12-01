import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CollectiblesSection } from "@/components/collectibles/section";
import { PageFrame, PageHeader, PageScroll } from "@/components/ui";

export const dynamic = "force-dynamic";

/**
 * The Library's collectibles: everything the catalog scan read, including
 * what the game's own window hides until it is unlocked. The account's
 * Collections tab shows the window as the game does.
 */
export default async function LibraryCollectiblesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return (
    <PageFrame>
      <Link href="/encyclopedia" className="mb-4 inline-flex shrink-0 items-center gap-1.5 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Encyclopedia
      </Link>
      <PageHeader
        title="Collectibles"
        subtitle="Every mount, pet, costume, memento and the rest that the catalog scan read, in the game's categories, with what you have marked. Your own Collections window is under Collections."
      />
      <PageScroll>
        <CollectiblesSection sp={sp} everything />
      </PageScroll>
    </PageFrame>
  );
}
