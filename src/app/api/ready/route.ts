import { NextResponse } from "next/server";
import { firstPageDrawn } from "@/lib/warm";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Answers once this server has drawn its first page.
 *
 * `/api/health` says the server is listening and must stay cheap. This one
 * says the window can be opened without a wait: the last save has been read
 * and the front page of the look last used has been drawn once. The launcher
 * asks it between "the app answers" and "open the window" (`firstPage` in
 * installer/run.go), and the update screen before it reloads the window
 * (`app-update.tsx`), each with a limit of its own.
 */
export async function GET() {
  await firstPageDrawn();
  return NextResponse.json({ ok: true, app: "nirnside" });
}
