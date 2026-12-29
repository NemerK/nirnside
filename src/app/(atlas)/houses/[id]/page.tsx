import { notFound } from "next/navigation";
import { GalleryView } from "@/components/gallery-view";
import { galleryCovers, listSpace } from "@/lib/db/gallery";
import { gallerySpaces, houseGallerySubject } from "@/lib/gallery/subject";

export const dynamic = "force-dynamic";

export default async function HouseGalleryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const subject = houseGallerySubject(decodeURIComponent(id));
  if (!subject) notFound();
  return <GalleryView subject={subject} photos={listSpace(subject.kind, subject.id)} spaces={gallerySpaces()} covers={Object.fromEntries(galleryCovers())} />;
}
