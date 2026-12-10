import { libraryTallies } from "@/lib/party/library";
import { Feather, Gem, Handshake, Home, Palette, Shirt, Star, Swords } from "lucide-react";
import { catalogCount } from "@/lib/db/catalog-queries";
import { getCatalogMeta } from "@/lib/catalog/import";
import { catalogPatchNow } from "@/lib/db/health";
import { AtlasEncyclopediaHub } from "@/components/atlas/encyclopedia";
import type { CatalogSource } from "@/lib/catalog/schema";

export const dynamic = "force-dynamic";

export default function EncyclopediaPage() {
  const meta = safe(() => getCatalogMeta());
  const counts = {
    set: safe(() => catalogCount("set")) ?? 0,
    skill: safe(() => catalogCount("skill")) ?? 0,
    skillline: safe(() => catalogCount("skillline")) ?? 0,
    cp: safe(() => catalogCount("cp")) ?? 0,
    grimoire: safe(() => catalogCount("grimoire")) ?? 0,
    script: safe(() => catalogCount("script")) ?? 0,
    house: safe(() => catalogCount("house")) ?? 0,
    companion: safe(() => catalogCount("companion")) ?? 0,
    collectible: safe(() => catalogCount("collectible")) ?? 0,
    recipe: safe(() => catalogCount("recipe")) ?? 0,
  };

  const have = safe(() => libraryTallies());

  const domains = [
    { href: "/encyclopedia/sets", title: "Item Sets", desc: "Bonuses, pieces, drop sources.", icon: Shirt, count: counts.set, unit: "sets", have: have?.sets },
    { href: "/encyclopedia/skills", title: "Skills & Morphs", desc: "Every line, ability and morph.", icon: Swords, count: counts.skillline, unit: "lines", have: have?.skills },
    { href: "/encyclopedia/champion-points", title: "Champion Points", desc: "The live constellation stars.", icon: Star, count: counts.cp, unit: "stars" },
    { href: "/encyclopedia/scribing", title: "Scribing", desc: "Grimoires, scripts, full combinations.", icon: Feather, count: counts.grimoire, unit: "grimoires", have: have?.scribing },
    { href: "/encyclopedia/houses", title: "Houses", desc: "Every home, where it is, how to get it, what it holds.", icon: Home, count: counts.house, unit: "houses", have: have?.houses },
    { href: "/encyclopedia/companions", title: "Companions", desc: "Who they are, their source, perk and keepsake.", icon: Handshake, count: counts.companion, unit: "companions", have: have?.companions },
    { href: "/encyclopedia/collectibles", title: "Collectibles", desc: "Every mount, pet, costume and memento the scan read, each with its source.", icon: Gem, count: counts.collectible, unit: "collectibles", have: have?.collectibles },
    { href: "/encyclopedia/outfit-styles", title: "Outfit Styles", desc: "Armor and weapon styles by slot and type, as the outfit window files them.", icon: Palette, count: have?.outfits?.total ?? 0, unit: "styles", have: have?.outfits },
  ];

  const totalsLine = `${counts.set} sets · ${counts.skillline} skill lines · ${counts.skill} abilities · ${counts.cp} CP stars · ${counts.grimoire} grimoires · ${counts.script} scripts · ${counts.house} houses · ${counts.companion} companions · ${counts.collectible} collectibles in the catalog.${counts.recipe ? ` The ${counts.recipe.toLocaleString()} recipes and furnishing plans it also read are under Craft.` : ""}`;

  return (
    <AtlasEncyclopediaHub
          domains={domains}
          source={meta?.source as CatalogSource | undefined}
          patch={safe(() => catalogPatchNow()) ?? meta?.patch}
          scannedOn={
            meta?.scannedAt
              ? new Date(meta.scannedAt * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
              : null
          }
          totalsLine={totalsLine}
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
