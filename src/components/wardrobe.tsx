"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Download, Shirt, Sparkles, Star, Utensils } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { GameIcon } from "@/components/game-icon";
import { SetHover } from "@/components/set-hover";
import { SkillHover } from "@/components/skill-hover";
import type { Wardrobe as WardrobeData, WardrobePage, WardrobeSetup, WardrobeZone } from "@/lib/snapshot/schema";
import { visibleWardrobePages, wardrobePageKey, wardrobePageTitle } from "@/lib/wardrobe/pages";
import { qualityText } from "@/lib/format";
import { copySetupImage, downloadSetupImage, type SetupImageMeta } from "@/lib/wardrobe/setup-image";
import {
  buildWardrobeExport,
  wardrobeExportFilename,
  wardrobeExportText,
  type WardrobeExportContext,
  type WardrobeExportScope,
} from "@/lib/wardrobe/export";

/** Download a setup/page/zone/whole wardrobe as JSON, and copy it to the clipboard. */
function saveWardrobe(
  scope: WardrobeExportScope,
  data: WardrobeData | WardrobeZone | WardrobePage | WardrobeSetup,
  ctx: WardrobeExportContext,
) {
  const payload = buildWardrobeExport(scope, data, ctx);
  const text = wardrobeExportText(payload);
  try {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = wardrobeExportFilename(scope, ctx);
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch {
    // Download can fail in locked-down webviews; clipboard below still works.
  }
  navigator.clipboard?.writeText(text).catch(() => {
    // Clipboard may be unavailable; the download already covers sharing.
  });
}

function SaveButton({
  label,
  onSave,
  className = "",
}: {
  label: string;
  onSave: () => void;
  className?: string;
}) {
  const [saved, setSaved] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        onSave();
        setSaved(true);
        window.setTimeout(() => setSaved(false), 1600);
      }}
      className={`inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-fg-muted transition hover:border-border-strong hover:text-fg ${className}`}
      title="Download this as a JSON file and copy it to your clipboard to share"
    >
      {saved ? <Check className="h-3 w-3 text-ok" /> : <Download className="h-3 w-3" />}
      {saved ? "Saved" : label}
    </button>
  );
}

function GearRow({ piece, hrefForSet }: { piece: WardrobeSetup["gear"][number]; hrefForSet: Record<string, string> }) {
  const setLink = piece.setName ? hrefForSet[piece.setName.toLowerCase()] : undefined;
  const detail = piece.trait || undefined;
  return (
    <SetHover
      className="nirn-tip-room block min-w-0"
      name={piece.setName}
      setId={piece.setId}
      itemName={piece.name || piece.slot}
      detail={detail || undefined}
    >
    <div className="flex items-center gap-2">
      <GameIcon name={piece.name || piece.slot} icon={piece.icon} size={26} />
      <div className="min-w-0">
        <div className={`truncate text-xs font-medium ${piece.quality ? qualityText(piece.quality) : "text-fg"}`}>
          {piece.name || piece.slot}
          {piece.mythic && <span className="ml-1 text-[10px] uppercase tracking-wider text-q-mythic">Mythic</span>}
        </div>
        <div className="flex flex-wrap gap-1 text-[10px] text-fg-subtle">
          <span>{piece.slot}</span>
          {piece.setName &&
            (setLink ? (
              <Link href={setLink} className="text-accent hover:underline">
                · {piece.setName}
              </Link>
            ) : (
              <span>· {piece.setName}</span>
            ))}
          {piece.trait && <span>· {piece.trait}</span>}
        </div>
      </div>
    </div>
    </SetHover>
  );
}

function SkillBar({ bar }: { bar: WardrobeSetup["bars"][number] }) {
  const filled = bar.skills.filter((s) => s.name);
  return (
    <div>
      <div className="mb-1 text-[10px] uppercase tracking-wider text-fg-subtle">
        {bar.bar === "front" ? "Front bar" : "Back bar"}
      </div>
      {filled.length === 0 ? (
        <div className="text-[11px] text-fg-subtle">No skills saved</div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {filled.map((s, i) => (
            <SkillHover
              key={`${s.name}-${i}`}
              name={s.name}
              description={s.description}
              source={s.description?.trim() ? "ingame" : undefined}
              detail={bar.bar === "front" ? "Front bar" : "Back bar"}
              labelled
              className="flex items-center gap-1"
            >
              <GameIcon name={s.name} icon={s.icon} size={24} />
            </SkillHover>
          ))}
        </div>
      )}
    </div>
  );
}

type CopyState = "idle" | "working" | "copied" | "downloaded";

function SetupCard({
  setup,
  hrefForSet,
  meta,
  onSave,
}: {
  setup: WardrobeSetup;
  hrefForSet: Record<string, string>;
  meta: SetupImageMeta;
  onSave: () => void;
}) {
  const gear = setup.gear.filter((g) => g.name || g.slot);
  const [state, setState] = useState<CopyState>("idle");

  async function copyImage() {
    if (state === "working") return;
    setState("working");
    const ok = await copySetupImage(setup, meta);
    if (ok) {
      setState("copied");
    } else {
      // Clipboard refused (permissions / browser) — hand them a file instead.
      await downloadSetupImage(setup, meta);
      setState("downloaded");
    }
    window.setTimeout(() => setState("idle"), 1800);
  }

  async function download() {
    await downloadSetupImage(setup, meta);
  }

  return (
    <Card className="p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-medium text-fg">{setup.name || "Unnamed setup"}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={copyImage}
            className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-fg-muted transition hover:border-border-strong hover:text-fg"
            title="Copy this setup as an image to paste to a friend"
          >
            {state === "copied" ? (
              <>
                <Check className="h-3 w-3 text-ok" /> Copied
              </>
            ) : state === "downloaded" ? (
              <>
                <Check className="h-3 w-3 text-ok" /> Saved image
              </>
            ) : state === "working" ? (
              <>
                <Copy className="h-3 w-3 animate-pulse" /> …
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" /> Copy image
              </>
            )}
          </button>
          <button
            type="button"
            onClick={download}
            className="inline-flex items-center rounded-md border border-border p-1 text-fg-muted transition hover:border-border-strong hover:text-fg"
            title="Download this setup as a PNG"
          >
            <Download className="h-3 w-3" />
          </button>
          <SaveButton label="Save JSON" onSave={onSave} />
        </div>
      </div>

      {gear.length > 0 && (
        <div className="mb-3">
          <div className="mb-1 flex items-center gap-1 text-[10px] uppercase tracking-wider text-fg-subtle">
            <Shirt className="h-3 w-3" /> Gear
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {gear.map((g, i) => (
              <GearRow key={`${g.slot}-${i}`} piece={g} hrefForSet={hrefForSet} />
            ))}
          </div>
        </div>
      )}

      {setup.bars.length > 0 && (
        <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {setup.bars.map((b) => (
            <SkillBar key={b.bar} bar={b} />
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {setup.cp.length > 0 && (
          <div className="flex items-center gap-1 text-[11px] text-fg-muted">
            <Star className="h-3 w-3 text-accent" />
            {setup.cp.slice(0, 6).join(", ")}
            {setup.cp.length > 6 ? ` +${setup.cp.length - 6}` : ""}
          </div>
        )}
        {setup.food?.name && (
          <div className="flex items-center gap-1 text-[11px] text-fg-muted">
            <Utensils className="h-3 w-3 text-accent" /> {setup.food.name}
          </div>
        )}
      </div>
    </Card>
  );
}

function PagePanel({
  zone,
  page,
  pageName,
  hrefForSet,
  character,
}: {
  zone: WardrobeZone;
  page: WardrobePage;
  pageName: string;
  hrefForSet: Record<string, string>;
  character: WardrobeExportContext["character"];
}) {
  const zoneCtx = { tag: zone.tag, name: zone.name };
  if (page.setups.length === 0) {
    return <p className="text-sm text-fg-muted">No setups on this page.</p>;
  }
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      {page.setups.map((s, si) => (
        <SetupCard
          key={`${s.name}-${si}`}
          setup={s}
          hrefForSet={hrefForSet}
          meta={{ character: character.name, zone: zone.name || zone.tag, page: pageName }}
          onSave={() =>
            saveWardrobe("setup", s, {
              character,
              zone: zoneCtx,
              page: { name: pageName },
              setup: { name: s.name || `Setup ${si + 1}` },
            })
          }
        />
      ))}
    </div>
  );
}

function countSetups(wardrobe: WardrobeData): number {
  let n = 0;
  for (const z of wardrobe.zones) for (const p of z.pages) n += p.setups.length;
  return n;
}

export function Wardrobe({
  wardrobe,
  hrefForSet = {},
  characterName = "Character",
  characterId,
}: {
  wardrobe: WardrobeData | null | undefined;
  hrefForSet?: Record<string, string>;
  characterName?: string;
  characterId?: string | null;
}) {
  const zones = (wardrobe?.zones ?? []).filter((z) => visibleWardrobePages(z).length > 0);
  const [zoneTag, setZoneTag] = useState(zones[0]?.tag ?? "");
  const [pageKey, setPageKey] = useState("");
  const [restored, setRestored] = useState(!characterId);
  const zone = zones.find((z) => z.tag === zoneTag) ?? zones[0];
  const pages = zone ? visibleWardrobePages(zone) : [];
  const storageKey = characterId ? `nirnside-wardrobe:${characterId}` : null;

  useEffect(() => {
    if (!storageKey) return;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as { zone?: string; page?: string };
        if (typeof saved.zone === "string" && saved.zone) setZoneTag(saved.zone);
        if (typeof saved.page === "string") setPageKey(saved.page);
      }
    } catch {
      /* keep the first page */
    }
    setRestored(true);
  }, [storageKey]);

  const savedPageKey = (() => {
    if (!zone) return "";
    const index = Math.max(
      0,
      pages.findIndex((page, i) => wardrobePageKey(zone.tag, page, i) === pageKey),
    );
    const current = pages[index] ?? pages[0];
    return current ? wardrobePageKey(zone.tag, current, index) : "";
  })();

  useEffect(() => {
    if (!storageKey || !restored || !zone) return;
    sessionStorage.setItem(storageKey, JSON.stringify({ zone: zone.tag, page: savedPageKey }));
  }, [storageKey, restored, zone, savedPageKey]);

  if (!wardrobe || !zone || zones.length === 0) {
    return (
      <p className="text-sm text-fg-muted">
        No Wizard&apos;s Wardrobe setups for this character. They show up after a logout with that addon installed.
      </p>
    );
  }
  const selectedIndex = Math.max(
    0,
    pages.findIndex((page, index) => wardrobePageKey(zone.tag, page, index) === pageKey),
  );
  const page = pages[selectedIndex] ?? pages[0];
  const pageName = page ? wardrobePageTitle(page, selectedIndex) : "";
  const selectedKey = page ? wardrobePageKey(zone.tag, page, selectedIndex) : "";
  const total = countSetups({ ...wardrobe, zones });
  const character = { id: characterId, name: characterName };
  const scoped = { ...wardrobe, zones };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Badge tone="muted">
          <Sparkles className="h-3 w-3" /> Wizard&apos;s Wardrobe
          {wardrobe.accountWide ? " · account-wide" : ""}
          <span className="text-fg-subtle">
            · {zones.length} zone{zones.length === 1 ? "" : "s"} · {total} setup{total === 1 ? "" : "s"}
          </span>
        </Badge>
        <div className="flex items-center gap-2">
          <span className="text-xs text-fg-subtle">Copy an image, or save JSON to share a setup.</span>
          <SaveButton label="Save all" onSave={() => saveWardrobe("wardrobe", scoped, { character })} />
        </div>
      </div>

      {zones.length > 1 && (
        <div className="mb-3 flex flex-wrap items-center gap-1">
          <div role="tablist" aria-label="Wardrobe zone" className="flex flex-wrap gap-1">
            {zones.map((z) => (
              <button
                key={z.tag}
                type="button"
                role="tab"
                aria-selected={z.tag === zone.tag}
                onClick={() => setZoneTag(z.tag)}
                className={`rounded-md px-3 py-1.5 text-sm transition ${
                  z.tag === zone.tag
                    ? "bg-accent-soft font-medium text-accent"
                    : "text-fg-muted hover:bg-surface-2 hover:text-fg"
                }`}
              >
                {z.name || z.tag}
              </button>
            ))}
          </div>
          <SaveButton
            label="Save zone"
            className="ml-auto"
            onSave={() => saveWardrobe("zone", zone, { character, zone: { tag: zone.tag, name: zone.name } })}
          />
        </div>
      )}

      {page ? (
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-fg">
              <span className="text-fg-subtle">Page</span>
              <select
                aria-label="Wardrobe page"
                value={selectedKey}
                onChange={(event) => setPageKey(event.target.value)}
                className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-fg focus:border-accent focus:outline-none"
              >
                {pages.map((entry, index) => (
                  <option key={wardrobePageKey(zone.tag, entry, index)} value={wardrobePageKey(zone.tag, entry, index)}>
                    {wardrobePageTitle(entry, index)}
                  </option>
                ))}
              </select>
            </label>
            <span className="text-xs text-fg-subtle">
              {page.setups.length} setup{page.setups.length === 1 ? "" : "s"}
            </span>
            <SaveButton
              label="Save page"
              className="ml-auto"
              onSave={() =>
                saveWardrobe("page", page, {
                  character,
                  zone: { tag: zone.tag, name: zone.name },
                  page: { name: pageName },
                })
              }
            />
          </div>
          <PagePanel
            zone={zone}
            page={page}
            pageName={pageName}
            hrefForSet={hrefForSet}
            character={character}
          />
        </div>
      ) : null}
    </div>
  );
}
