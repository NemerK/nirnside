import { NextResponse } from "next/server";
import { recipeBook, recipeBookStamp } from "@/lib/db/catalog-queries";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Every recipe and plan from the catalog scan, for the recipe book
 * (`useRecipeBook`). It is megabytes and the same for every character, so
 * it is not sent inside each crafting page: the page carries its stamp, the
 * book is asked for once under that stamp, and the browser keeps it for as
 * long as the stamp stands (it is a hash of the book itself).
 */
export async function GET(req: Request) {
  const stamp = recipeBookStamp();
  const asked = new URL(req.url).searchParams.get("v");
  const res = NextResponse.json({ stamp, entries: recipeBook() });
  // Only an answer asked for under its own stamp may be kept; any other is read again next time.
  res.headers.set("Cache-Control", stamp && asked === stamp ? "private, max-age=31536000, immutable" : "no-store");
  return res;
}
