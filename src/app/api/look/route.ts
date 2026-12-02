import { NextResponse } from "next/server";
import { getPreferredLook, setPreferredLook } from "@/lib/db/look";
import { LOOK_COOKIE, isLookId } from "@/lib/looks";

/** As long as browsers keep a cookie; every visit to a look renews it. */
const KEEP_SECONDS = 400 * 24 * 60 * 60;

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ look: getPreferredLook() });
}

/** Body: { look }. Remembers the look Nirnside opens in. */
export async function PUT(req: Request) {
  let body: { look?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if (!isLookId(body.look)) return NextResponse.json({ error: "That is not one of Nirnside's looks." }, { status: 400 });
  try {
    setPreferredLook(body.look);
    const res = NextResponse.json({ look: body.look });
    res.cookies.set(LOOK_COOKIE, body.look, { path: "/", maxAge: KEEP_SECONDS, sameSite: "lax", httpOnly: true });
    return res;
  } catch {
    return NextResponse.json({ error: "Could not remember the look." }, { status: 500 });
  }
}
