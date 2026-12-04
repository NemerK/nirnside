import { NextResponse } from "next/server";
import { liveRev } from "@/lib/db/live";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * The revision of the data under the pages (lib/db/live.ts): one small
 * read. Open windows ask every couple of seconds while they are in view
 * and redraw when it has moved, so a new save shows without a reload.
 */
export function GET() {
  return NextResponse.json({ rev: liveRev() }, { headers: { "cache-control": "no-store" } });
}
