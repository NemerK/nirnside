"use client";

import { useEffect, useState } from "react";
import type { CatalogRecipe } from "@/lib/catalog/schema";

/**
 * The catalog's recipe book in the browser: asked for once under its stamp
 * and shared by every page open in this tab. A crafting page used to carry
 * the whole book (megabytes) inside it, for every character, whichever tab
 * was looked at.
 */
const books = new Map<string, Promise<CatalogRecipe[]>>();

function load(stamp: string): Promise<CatalogRecipe[]> {
  let book = books.get(stamp);
  if (!book) {
    book = fetch(`/api/recipe-book?v=${encodeURIComponent(stamp)}`)
      .then((res) => (res.ok ? (res.json() as Promise<{ entries?: CatalogRecipe[] }>) : { entries: [] }))
      .then((data) => data.entries ?? [])
      .catch(() => {
        // Not kept: the next page that asks tries again.
        books.delete(stamp);
        return [] as CatalogRecipe[];
      });
    books.set(stamp, book);
  }
  return book;
}

/**
 * The recipe book under this stamp: `entries` once it is here, `waiting`
 * until then. With no stamp there is no book (no scan has read one).
 * It is fetched as soon as the page is idle, so it is here by the time a
 * tab that shows it is clicked.
 */
export function useRecipeBook(stamp: string | null | undefined): { entries: CatalogRecipe[]; waiting: boolean } {
  const [got, setGot] = useState<{ stamp: string; entries: CatalogRecipe[] } | null>(null);
  useEffect(() => {
    if (!stamp) return;
    let live = true;
    void load(stamp).then((entries) => {
      if (live) setGot({ stamp, entries });
    });
    return () => {
      live = false;
    };
  }, [stamp]);
  if (!stamp) return { entries: [], waiting: false };
  if (got && got.stamp === stamp) return { entries: got.entries, waiting: false };
  return { entries: [], waiting: true };
}
