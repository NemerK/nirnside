import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OutfitBook } from "@/components/outfit-book";
import { PageFrame, PageHeader, PageScroll } from "@/components/ui";
import { outfitBookData } from "@/lib/party/outfit-book";

export const dynamic = "force-dynamic";

export default async function LibraryOutfitStylesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const data = outfitBookData();
  return (
    <PageFrame>
      <Link href="/encyclopedia" className="mb-4 inline-flex shrink-0 items-center gap-1.5 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Encyclopedia
      </Link>
      <PageHeader
        title="Outfit Styles"
        subtitle={
          data.book.total > 0
            ? `${data.book.unlocked.toLocaleString()} of ${data.book.total.toLocaleString()} unlocked. Filed as the game's outfit window files them: armor or weapon, the slot, then the game's own headings.`
            : "Every outfit style, filed as the game's outfit window files them. Listed after a logout with the Snapshot addon on."
        }
      />
      <PageScroll>
        <OutfitBook book={data.book} knownStyles={data.knownStyles} initialQuery={typeof sp.q === "string" ? sp.q : ""} />
      </PageScroll>
    </PageFrame>
  );
}
