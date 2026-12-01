import { getAccount, getHouses, getOutfitStyles, getStickerbook, getStickerbookStats } from "@/lib/db/queries";
import { presentCollections } from "@/lib/collections/present";
import { AtlasCollectionsHub } from "@/components/atlas/collections-hub";

export const dynamic = "force-dynamic";

export default async function CollectionsPage() {
  const stickerbook = safe(() => getStickerbook()) ?? [];
  const stickerStats = safe(() => getStickerbookStats()) ?? { total: 0, collected: 0, sets: 0 };
  const outfitStyles = safe(() => getOutfitStyles()) ?? [];
  const houses = safe(() => getHouses()) ?? [];
  const collections = presentCollections({
    stickerbook,
    stickerStats,
    outfitStyles,
    houses,
  });

  return (
    <AtlasCollectionsHub
          collections={collections}
          mythics={safe(() => getAccount()?.mythics ?? []) ?? []}
        />
  );
}

function safe<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}
