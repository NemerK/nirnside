import { NextResponse } from "next/server";
import { getPreferences, setPreferences } from "@/lib/prefs/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ preferences: getPreferences() });
}

export async function POST(req: Request) {
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, preferences: setPreferences(body) });
}
