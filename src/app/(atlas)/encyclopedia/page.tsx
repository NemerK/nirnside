import { sourceTallies } from "@/lib/game/collectibles";
import { collectiblesPageData } from "@/lib/party/collectibles";
import { libraryTallies } from "@/lib/party/library";
import { Feather, Gem, Handshake, Home, PackageOpen, Shirt, Star, Swords } from "lucide-react";
import { catalogCount } from "@/lib/db/catalog-queries";
import { getCatalogMeta } from "@/lib/catalog/import";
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
    crate: safe(() => sourceTallies(collectiblesPageData().collection).find((t) => t.id === "crate")?.total) ?? 0,
  };

  const have = safe(() => libraryTallies());

  const domains = [
    { href: "/encyclopedia/sets", title: "Item Sets", desc: "Bonuses, pieces, drop sources.", icon: Shirt, count: counts.set, unit: "sets", have: have?.sets },
    { href: "/encyclopedia/skills", title: "Skills & Morphs", desc: "Every line, ability and morph.", icon: Swords, count: counts.skillline, unit: "lines", have: have?.skills },
    { href: "/encyclopedia/champion-points", title: "Champion Points", desc: "The live constellation stars.", icon: Star, count: counts.cp, unit: "stars" },
    { href: "/encyclopedia/scribing", title: "Scribing", desc: "Grimoires, scripts, full combinations.", icon: Feather, count: counts.grimoire, unit: "grimoires", have: have?.scribing },
    { href: "/encyclopedia/houses", title: "Houses", desc: "Every home, where it is, how to get it, what it holds.", icon: Home, count: counts.house, unit: "houses", have: have?.houses },
    { href: "/encyclopedia/companions", title: "Companions", desc: "Who they are, their source, perk and keepsake.", icon: Handshake, count: counts.companion, unit: "companions", have: have?.companions },
    { href: "/collectibles", title: "Collectibles", desc: "Mounts, pets, costumes, mementos and more, each with its source.", icon: Gem, count: counts.collectible, unit: "collectibles", have: have?.collectibles },
    { href: "/collectibles?src=crate", title: "Crown Crates", desc: "Everything the game says comes from Crown Crates, and the crates you hold.", icon: PackageOpen, count: counts.crate, unit: "collectibles", have: have?.crates },
  ];

  const totalsLine = `${counts.set} sets · ${counts.skillline} skill lines · ${counts.skill} abilities · ${counts.cp} CP stars · ${counts.grimoire} grimoires · ${counts.script} scripts · ${counts.house} houses · ${counts.companion} companions in the catalog. More domains (items, collectibles, antiquities, quests) ingest per patch into this same database.`;

  return (
    <AtlasEncyclopediaHub
          domains={domains}
          source={meta?.source as CatalogSource | undefined}
          patch={meta?.patch}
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
