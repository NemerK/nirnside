import { NextResponse } from "next/server";
import { markNewsSeen } from "@/lib/whats-new/read";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** The window was closed (or had nothing to show): remember the newest entry the player has been shown. */
export async function POST(req: Request) {
  let body: { seen?: unknown } = {};
  try {
    body = (await req.json()) as { seen?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if (!markNewsSeen(body?.seen)) return NextResponse.json({ error: "No such entry." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
