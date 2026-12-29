import { NextResponse } from "next/server";
import { orderSpace } from "@/lib/db/gallery";
import { gallerySubject } from "@/lib/gallery/subject";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** A space's own order, as the player laid its pictures out. */
export async function POST(req: Request) {
  let body: { kind?: unknown; owner?: unknown; ids?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Could not read that." }, { status: 400 });
  }
  const subject = gallerySubject(String(body.kind ?? ""), String(body.owner ?? ""));
  if (!subject || !Array.isArray(body.ids)) return NextResponse.json({ error: "That gallery does not exist." }, { status: 404 });
  orderSpace(subject.kind, subject.id, body.ids);
  return NextResponse.json({ ok: true });
}
