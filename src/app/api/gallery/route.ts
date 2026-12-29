import { NextResponse } from "next/server";
import { addPicture, galleryCovers, listSpace, listWall } from "@/lib/db/gallery";
import { GalleryError, PICTURE_MAX_BYTES, takenFromName } from "@/lib/gallery/rules";
import { gallerySpaces, gallerySubject } from "@/lib/gallery/subject";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** What a gallery needs beside its pictures: the spaces there are, and their covers. */
function around() {
  return { spaces: gallerySpaces(), covers: Object.fromEntries(galleryCovers()) };
}

/** The wall, or one space's pictures (`?kind=character&owner=…`). */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const kind = q.get("kind");
  const owner = q.get("owner");
  if (kind && owner) {
    const subject = gallerySubject(kind, owner);
    if (!subject) return NextResponse.json({ error: "That gallery does not exist." }, { status: 404 });
    return NextResponse.json({ pictures: listSpace(subject.kind, subject.id), ...around() });
  }
  return NextResponse.json({ pictures: listWall(q.get("all") === "1"), ...around() });
}

/** Add one picture: the file, the small copy the browser made of it, and where to place it. */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Could not read that picture." }, { status: 400 });
  }
  const file = form.get("photo");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a picture." }, { status: 400 });
  if (file.size > PICTURE_MAX_BYTES) return NextResponse.json({ error: `Each picture must be ${PICTURE_MAX_BYTES / 1024 / 1024} MB or smaller.` }, { status: 400 });

  const kind = form.get("kind");
  const owner = form.get("owner");
  let place: { kind: string; id: string } | null = null;
  if (typeof kind === "string" && typeof owner === "string" && kind && owner) {
    const subject = gallerySubject(kind, owner);
    if (!subject) return NextResponse.json({ error: "That gallery does not exist." }, { status: 404 });
    place = { kind: subject.kind, id: subject.id };
  }
  const number = (name: string) => {
    const v = Number(form.get(name));
    return Number.isFinite(v) && v > 0 ? v : null;
  };
  const thumb = form.get("thumb");
  try {
    const picture = addPicture({
      bytes: new Uint8Array(await file.arrayBuffer()),
      thumb: thumb instanceof File ? new Uint8Array(await thumb.arrayBuffer()) : null,
      place,
      takenAt: takenFromName(file.name, number("modified")),
      width: number("width"),
      height: number("height"),
    });
    return NextResponse.json({ picture });
  } catch (err) {
    return NextResponse.json({ error: err instanceof GalleryError ? err.message : "Could not save that picture." }, { status: 400 });
  }
}
