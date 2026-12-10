import { NextResponse } from "next/server";
import { restoreKept } from "@/lib/snapshot/kept";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Put a kept copy of the save back over the save file (lib/snapshot/kept.ts).
 * Only ever on the player's click, from Data health.
 */
export async function POST(req: Request) {
  let which: unknown;
  try {
    which = ((await req.json()) as { which?: unknown }).which;
  } catch {
    which = undefined;
  }
  if (which !== "latest" && which !== "fuller") {
    return NextResponse.json({ ok: false, error: "Nothing to put back." }, { status: 400 });
  }
  const result = await restoreKept(which);
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
