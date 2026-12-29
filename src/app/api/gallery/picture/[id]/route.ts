import { NextResponse } from "next/server";
import { changePicture, deletePicture, readPicture, setThumb, type PictureChange } from "@/lib/db/gallery";
import { GalleryError, THUMB_MAX_BYTES } from "@/lib/gallery/rules";
import { gallerySubject } from "@/lib/gallery/subject";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };
const refused = (err: unknown, fallback: string) => NextResponse.json({ error: err instanceof GalleryError ? err.message : fallback }, { status: 400 });

/** The picture itself, or with `?small=1` its small copy (the picture itself where none has been made yet). */
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const small = new URL(req.url).searchParams.get("small") === "1";
  const file = readPicture(id, small);
  if (!file) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.mime,
      "X-Content-Type-Options": "nosniff",
      // A picture never changes under its id. A small copy that was asked for and is not there yet may still come.
      "Cache-Control": small && !file.small ? "private, no-cache" : "private, max-age=31536000, immutable",
    },
  });
}

/** Change what the player says about a picture: its caption, its star, the wall, where it is placed, whose cover it is. */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  let body: PictureChange;
  try {
    body = (await req.json()) as PictureChange;
  } catch {
    return NextResponse.json({ error: "Could not read that." }, { status: 400 });
  }
  // A picture is only placed with a character or a house this account has.
  for (const target of [body.place, body.cover]) {
    if (target && target.on && !gallerySubject(String(target.kind), String(target.id))) return NextResponse.json({ error: "That gallery does not exist." }, { status: 404 });
  }
  try {
    return NextResponse.json({ picture: changePicture(id, body) });
  } catch (err) {
    return refused(err, "Could not change that picture.");
  }
}

/** Keep the small copy the browser made of a picture that had none. */
export async function PUT(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  try {
    const bytes = new Uint8Array(await req.arrayBuffer());
    if (bytes.length > THUMB_MAX_BYTES) throw new GalleryError("That is not a small copy of a picture.");
    setThumb(id, bytes);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return refused(err, "Could not keep that.");
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  try {
    deletePicture(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return refused(err, "Could not delete that picture.");
  }
}
