import { NextResponse } from "next/server";
import { createRaid, listRaids } from "@/lib/db/raids";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    return NextResponse.json({ raids: listRaids() });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not load the calendar." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  try {
    return NextResponse.json({ raid: createRaid(body) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not save the raid." }, { status: 400 });
  }
}
