import { Gallery } from "@/components/gallery/gallery";
import { PageFrame, PageHeader, PageScroll } from "@/components/ui";
import { galleryCovers, listWall } from "@/lib/db/gallery";
import { gallerySpaces } from "@/lib/gallery/subject";

export const dynamic = "force-dynamic";

/**
 * The gallery of the whole account: the wall of every picture, whoever or
 * wherever it was placed with. One page, shown by every look. A
 * character's or a house's own space is the same component given that
 * space (components/gallery/gallery.tsx).
 */
export default function GalleryPage() {
  return (
    <PageFrame>
      <PageHeader title="Gallery" subtitle="Every picture you have added, of anyone and anywhere. They stay on this computer." />
      <PageScroll>
        <Gallery space={null} initial={listWall(true)} spaces={gallerySpaces()} covers={Object.fromEntries(galleryCovers())} />
      </PageScroll>
    </PageFrame>
  );
}
