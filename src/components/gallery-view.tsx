import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AtlasSection } from "@/components/atlas/section";
import { Gallery } from "@/components/gallery/gallery";
import type { Picture } from "@/lib/gallery/rules";
import type { GallerySpace, GallerySubject } from "@/lib/gallery/subject";

export function GalleryView({ subject, photos, spaces, covers }: { subject: GallerySubject; photos: Picture[]; spaces: GallerySpace[]; covers: Record<string, string> }) {
  const board = <Gallery space={{ kind: subject.kind, id: subject.id, name: subject.title }} initial={photos} spaces={spaces} covers={covers} />;
  const back = (
    <Link
      href={subject.backHref}
      className="mb-4 inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-fg"
    >
      <ArrowLeft className="h-4 w-4" /> {subject.backLabel}
    </Link>
  );
  const subtitle = `${subject.detail}. Pictures stay on this computer; each is also on the wall of the whole account unless you say otherwise.`;

  return (
    <AtlasSection title={subject.title} subtitle={subtitle}>
          {back}
          {board}
        </AtlasSection>
  );
}
