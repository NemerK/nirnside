import { BadgeCheck, BookOpen, TriangleAlert } from "lucide-react";
import { fromGame, type CatalogSource } from "@/lib/catalog/schema";
import { Badge } from "./ui";

/** What "Nirnside's scan" means, for a title or a note. */
export const PUBLISHED_SCAN_NOTE =
  "Read from the game by Nirnside's own scan, not on this computer. Numbers in tooltips are as the game showed them to the character that scanned. Type /nirncatalog in game to read the catalog on your own character.";

/**
 * Communicates the accuracy rule at the point of use: in-game data is verified
 * truth; community/reference data is explicitly flagged as not-yet-verified.
 * Nirnside's published scan is the game's data too, and says whose scan it is.
 */
export function SourceBadge({ source }: { source: CatalogSource }) {
  if (source === "ingame") {
    return (
      <Badge tone="ok">
        <BadgeCheck className="h-3 w-3" /> In-game verified
      </Badge>
    );
  }
  if (source === "published") {
    return (
      <span title={PUBLISHED_SCAN_NOTE}>
        <Badge tone="ok">
          <BadgeCheck className="h-3 w-3" /> In-game · Nirnside&apos;s scan
        </Badge>
      </span>
    );
  }
  if (source === "community") {
    return (
      <Badge tone="muted">
        <BookOpen className="h-3 w-3" /> Community
      </Badge>
    );
  }
  return (
    <Badge tone="muted">
      <TriangleAlert className="h-3 w-3" /> Reference · verify in-game
    </Badge>
  );
}

export function UnverifiedNote({ source }: { source: CatalogSource }) {
  if (fromGame(source)) return null;
  return (
    <p className="mt-2 text-xs text-fg-subtle">
      Numeric values aren&apos;t shown until confirmed by an in-game scan. Run the{" "}
      <code className="rounded bg-surface-2 px-1">NirnsideCatalog</code> addon to replace this with in-game-verified
      data.
    </p>
  );
}
