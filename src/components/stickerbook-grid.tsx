"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, ChevronRight, Minus, Search } from "lucide-react";
import type { MythicSet } from "@/lib/snapshot/schema";
import type { StickerbookSetView } from "@/lib/stickerbook/seen";
import { findMythic, isMythicSet } from "@/lib/game/mythics";
import { mythicAnchor } from "@/lib/collections/mythic-links";
import { ARMOR_SLOTS, ARMOR_WEIGHTS, arrangePieces } from "@/lib/stickerbook/arrange";
import { GameIcon } from "./game-icon";

type SetWithTotals = StickerbookSetView & { href?: string };

const STATUS = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "incomplete", label: "Incomplete" },
  { key: "complete", label: "Complete" },
] as const;

type Status = (typeof STATUS)[number]["key"];

interface SubNode {
  name: string;
  order: number;
  collected: number;
  total: number;
  newCount: number;
}
interface ParentNode {
  name: string;
  order: number;
  collected: number;
  total: number;
  newCount: number;
  subs: SubNode[];
}

export function StickerbookGrid({
  sets,
  contained = false,
  mythics = [],
  compact = false,
  searchSlot,
  heading: headingOverride,
  grouped = false,
}: {
  sets: SetWithTotals[];
  contained?: boolean;
  mythics?: MythicSet[];
  /** A search box the page owns (it searches every category on the server). Replaces the local one. */
  searchSlot?: ReactNode;
  heading?: string;
  /** Head each run of sets with its category and zone, for results drawn from several. */
  grouped?: boolean;
  /**
   * Party's set list: the page already chose the category, so no side list,
   * and each set shows only its missing pieces until opened.
   */
  compact?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [parent, setParent] = useState<string | null>(null);
  const [sub, setSub] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [hoveredSeen, setHoveredSeen] = useState<Set<string>>(new Set());
  const openMythic = useMythicHash();

  function pieceIsNew(p: { isNew: boolean; pieceKey: string }): boolean {
    return p.isNew && !hoveredSeen.has(p.pieceKey);
  }

  function markPieceSeen(key: string) {
    if (!key || hoveredSeen.has(key)) return;
    setHoveredSeen((prev) => new Set(prev).add(key));
    void fetch("/api/stickerbook/seen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keys: [key] }),
    });
  }

  const visibleNewBySet = useMemo(() => {
    const map = new Map<number, number>();
    for (const s of sets) {
      map.set(s.setId, s.pieces.filter((p) => pieceIsNew(p)).length);
    }
    return map;
  }, [sets, hoveredSeen]);

  // Build the in-game two-level tree (category -> subcategory) in game order.
  const tree = useMemo<ParentNode[]>(() => {
    const parents = new Map<string, ParentNode & { subMap: Map<string, SubNode> }>();
    for (const s of sets) {
      const pName = s.category || "Unknown";
      const p =
        parents.get(pName) ??
        (() => {
          const node = {
            name: pName,
            order: s.categoryOrder ?? 0,
            collected: 0,
            total: 0,
            newCount: 0,
            subs: [],
            subMap: new Map(),
          };
          parents.set(pName, node);
          return node;
        })();
      p.collected += s.collected;
      p.total += s.total;
      p.newCount += visibleNewBySet.get(s.setId) ?? 0;
      p.order = Math.min(p.order || s.categoryOrder || 0, s.categoryOrder || 0) || p.order;

      const subName = s.subcategory;
      if (subName) {
        const sn =
          p.subMap.get(subName) ?? { name: subName, order: s.subOrder ?? 0, collected: 0, total: 0, newCount: 0 };
        sn.collected += s.collected;
        sn.total += s.total;
        sn.newCount += visibleNewBySet.get(s.setId) ?? 0;
        p.subMap.set(subName, sn);
      }
    }
    const arr = Array.from(parents.values()).map((p) => ({
      name: p.name,
      order: p.order,
      collected: p.collected,
      total: p.total,
      newCount: p.newCount,
      subs: Array.from(p.subMap.values()).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)),
    }));
    return arr.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  }, [sets, visibleNewBySet]);

  const grand = useMemo(
    () => sets.reduce((a, s) => ({ collected: a.collected + s.collected, total: a.total + s.total }), {
      collected: 0,
      total: 0,
    }),
    [sets],
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return sets.filter((s) => {
      if (parent && (s.category || "Unknown") !== parent) return false;
      if (sub && s.subcategory !== sub) return false;
      if (q && !searchSlot && !s.name.toLowerCase().includes(q)) return false;
      const complete = s.total > 0 && s.collected === s.total;
      const fresh = (visibleNewBySet.get(s.setId) ?? 0) > 0;
      if (status === "new" && !fresh) return false;
      if (status === "complete" && !complete) return false;
      if (status === "incomplete" && complete) return false;
      return true;
    });
  }, [sets, search, status, parent, sub, visibleNewBySet, searchSlot]);

  function selectAll() {
    setParent(null);
    setSub(null);
  }
  function selectParent(name: string) {
    setParent(name);
    setSub(null);
    setExpanded(new Set([name]));
  }
  function toggleExpand(name: string) {
    setExpanded((current) => (current.has(name) ? new Set() : new Set([name])));
  }

  const heading = headingOverride ?? sub ?? parent ?? "All Sets";

  return (
    <div className={contained ? "flex flex-col gap-4 lg:flex-row" : "flex min-h-0 flex-1 flex-col gap-4 lg:flex-row"}>
      {/* Category tree has its own scroll; it never overlays the set cards. */}
      <aside
        className={
          compact
            ? "hidden"
            : contained
            ? "shrink-0 bg-bg pr-1 lg:sticky lg:top-0 lg:max-h-[calc(100vh-6rem)] lg:w-64 lg:self-start lg:overflow-y-auto"
            : "max-h-[36vh] shrink-0 overflow-y-auto bg-bg pr-1 lg:max-h-none lg:min-h-0 lg:w-64 lg:self-stretch"
        }
      >
          <button aria-pressed={!parent}
            onClick={selectAll}
            className={`mb-1 flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
              !parent
                ? "border-accent/50 bg-accent-soft text-fg"
                : "border-border bg-surface/70 text-fg-muted hover:text-fg"
            }`}
          >
            <span className="flex min-w-0 items-center gap-1.5 font-medium">
              All Sets
              {(sets.reduce((n, s) => n + (visibleNewBySet.get(s.setId) ?? 0), 0) > 0) && <NewBang />}
            </span>
            <span className={`text-xs ${!parent ? "text-accent" : "text-fg-subtle"}`}>
              {grand.collected}/{grand.total}
            </span>
          </button>

          {tree.map((p) => {
            const isOpen = expanded.has(p.name);
            const parentActive = parent === p.name && !sub;
            const done = p.total > 0 && p.collected === p.total;
            return (
              <div key={p.name} className="mb-0.5">
                <div
                  className={`flex items-center gap-1 rounded-lg border px-1 transition-colors ${
                    parentActive ? "border-accent/50 bg-accent-soft" : "border-transparent hover:bg-surface-2/50"
                  }`}
                >
                  {p.subs.length > 0 ? (
                    <button
                      onClick={() => toggleExpand(p.name)}
                      aria-label={isOpen ? "Collapse" : "Expand"}
                      className="flex h-6 w-6 shrink-0 items-center justify-center text-fg-subtle hover:text-fg"
                    >
                      <ChevronRight className={`h-4 w-4 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                    </button>
                  ) : (
                    <span className="h-6 w-6 shrink-0" />
                  )}
                  <button
                    onClick={() => selectParent(p.name)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 py-2 text-left text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      {done && <Check className="h-3.5 w-3.5 shrink-0 text-accent" />}
                      <span className={`truncate font-medium ${parentActive ? "text-fg" : "text-fg-muted"}`}>
                        {p.name}
                      </span>
                      {p.newCount > 0 && <NewBang />}
                    </span>
                    <span className={`shrink-0 text-xs ${parentActive ? "text-accent" : "text-fg-subtle"}`}>
                      {p.collected}/{p.total}
                    </span>
                  </button>
                </div>

                {isOpen &&
                  p.subs.map((sn) => {
                    const active = sub === sn.name;
                    const subDone = sn.total > 0 && sn.collected === sn.total;
                    return (
                      <button aria-pressed={active}
                        key={sn.name}
                        onClick={() => {
                          setParent(p.name);
                          setSub(sn.name);
                          setExpanded(new Set([p.name]));
                        }}
                        className={`ml-7 flex w-[calc(100%-1.75rem)] items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors ${
                          active ? "bg-accent-soft text-fg" : "text-fg-muted hover:bg-surface-2/50 hover:text-fg"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          {subDone && <Check className="h-3 w-3 shrink-0 text-accent" />}
                          <span className="truncate">{sn.name}</span>
                          {sn.newCount > 0 && <NewBang />}
                        </span>
                        <span className={`shrink-0 text-xs ${active ? "text-accent" : "text-fg-subtle"}`}>
                          {sn.collected}/{sn.total}
                        </span>
                      </button>
                    );
                  })}
              </div>
            );
          })}
      </aside>

      {/* Sets — search stays put; only the card list scrolls. */}
      <div className={contained ? "min-w-0 flex-1" : "flex min-h-0 min-w-0 flex-1 flex-col"}>
        <div className="flex shrink-0 flex-wrap items-center gap-2 bg-bg pb-3">
          {searchSlot ?? (
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search sets…"
                className="w-full rounded-lg border border-border bg-surface py-2 pl-9 pr-3 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
              />
            </div>
          )}
          <div className="inline-flex rounded-lg border border-border bg-surface p-0.5">
            {STATUS.map((s) => (
              <button aria-pressed={status === s.key}
                key={s.key}
                onClick={() => setStatus(s.key)}
                className={`rounded-md px-2.5 py-1.5 text-sm transition-colors ${
                  status === s.key ? "bg-accent text-accent-fg" : "text-fg-muted hover:text-fg"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-3 flex shrink-0 items-center gap-2 text-sm">
          <span className="font-medium text-fg">{heading}</span>
          <span className="text-fg-subtle">
            · {filtered.length} {filtered.length === 1 ? "set" : "sets"}
          </span>
        </div>

        <div className={contained ? "" : "min-h-0 flex-1 overflow-y-auto"}>
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface/70 px-6 py-12 text-center text-sm text-fg-muted">
              No sets match these filters.
            </div>
          ) : (
            <div className={compact ? "grid grid-cols-1 gap-3 xl:grid-cols-2" : "grid grid-cols-1 gap-3 lg:grid-cols-2"}>
              {filtered.map((s, i) => (
                <Fragment key={s.setId}>
                {grouped && groupOf(s) !== groupOf(filtered[i - 1]) ? (
                  <p className={`col-span-full text-[13px] text-fg-muted ${i > 0 ? "mt-3" : ""}`}>{groupOf(s)}</p>
                ) : null}
                <SetCard
                  compact={compact}
                  set={s}
                  mythic={mythicForSet(s, mythics)}
                  openLeads={openMythic === mythicAnchor(s.setId)}
                  newCount={visibleNewBySet.get(s.setId) ?? 0}
                  pieceIsNew={pieceIsNew}
                  onSeePiece={markPieceSeen}
                />
                </Fragment>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function groupOf(s: SetWithTotals | undefined): string {
  if (!s) return "";
  return s.subcategory ? `${s.category} › ${s.subcategory}` : s.category || "Other";
}

// Older snapshots stored a meaningless slot code (e.g. "Slot 1.97e-3"); never
// show that.
const SLOT_CODE = /^slot\s+[-\d.eE+]+$/i;

/**
 * The label for one collected/missing piece.
 *
 * The game gives us the real item name for many sets ("Helm of the Veiled
 * Heritance", "Slimecraw Helmet"). For others — Infinite Archive and similar —
 * the collection API returns only the slot ("Hat", "Helmet"), so the snapshot
 * stored that slot as the name. We do NOT want half the sets showing full item
 * names and half showing a bare slot, so when only a slot is known we compose
 * the item's real name the way ESO names those pieces: "<Set> <Slot>"
 * (e.g. "Aerie's Cry Helmet"). Set name and slot are both real in-game strings;
 * nothing is invented.
 */
function pieceLabel(p: { name?: string; type?: string; slot?: string }, setName: string): string {
  const clean = (v?: string) => {
    const t = (v ?? "").trim();
    return !t || SLOT_CODE.test(t) ? "" : t;
  };
  const name = clean(p.name);
  const slot = clean(p.slot);
  const type = clean(p.type);

  // A genuine item name is more than just the slot label the game fell back to.
  const isBareSlot = !name || name === slot || name === type;
  if (!isBareSlot) return name;

  const slotWord = slot || type;
  if (!slotWord) return name || "Piece";
  // Do not double the set name if the slot label already carries it.
  if (slotWord.toLowerCase().includes(setName.trim().toLowerCase())) return slotWord;
  return `${setName} ${slotWord}`;
}

function MythicComponents({ mythic }: { mythic: MythicSet | null }) {
  const leads = [...(mythic?.leads ?? [])].sort((a, b) => Number(a.recovered) - Number(b.recovered));
  const got = leads.filter((lead) => lead.recovered).length;
  return (
    <div className="mt-3 border-t border-border pt-2">
      <div className="text-[10px] font-medium uppercase tracking-wide text-fg-subtle">
        Components{leads.length > 0 ? ` ${got}/${leads.length}` : ""}
      </div>
      {leads.length === 0 ? (
        <p className="mt-1 text-xs text-fg-subtle">These show up after a logout with the addon.</p>
      ) : (
        <ul className="mt-1.5 space-y-1.5">
          {leads.map((lead) => (
            <li key={lead.antiquityId} className="flex items-start gap-2 text-xs">
              <GameIcon name={lead.name} icon={lead.icon} size={18} bare />
              <div className="min-w-0">
                <div className={lead.recovered ? "text-fg-muted" : "text-fg"}>{lead.name}</div>
                {lead.recovered ? (
                  <div className="text-fg-subtle">Excavated</div>
                ) : lead.hasLead ? (
                  <div className="text-accent">{lead.zone ? `Lead in hand · Scry in ${lead.zone}` : "Lead in hand"}</div>
                ) : (
                  <div className="text-fg-subtle">Lead not found</div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NewBang({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[10px] font-black leading-none text-black shadow-sm ${className}`}
      aria-hidden
    >
      !
    </span>
  );
}

function mythicForSet(set: SetWithTotals, mythics: MythicSet[]): MythicSet | null {
  if (!isMythicSet(set)) return null;
  // Stickerbook ids are item-set ids. Mythic ids are antiquity ids. Match the name.
  return findMythic(mythics, { name: set.name }) ?? null;
}

function useMythicHash(): string | null {
  const [hash, setHash] = useState<string | null>(null);
  useEffect(() => {
    const read = () => {
      const raw = decodeURIComponent(window.location.hash.replace(/^#/, ""));
      setHash(raw.startsWith("mythic-") ? raw : null);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return hash;
}

/**
 * Every piece of a set at a glance, laid out like the game's sticker book:
 * armor by weight and slot, then jewelry, then weapons. Collected pieces are
 * lit; missing ones are faded with a dashed edge. Hover for the name.
 */
function SetPieces({
  set: s,
  pieceIsNew,
  onSeePiece,
}: {
  set: SetWithTotals;
  pieceIsNew: (p: { isNew: boolean; pieceKey: string }) => boolean;
  onSeePiece: (key: string) => void;
}) {
  if (s.pieces.length === 0) return null;
  const a = arrangePieces(s.pieces);
  const missing = s.pieces.filter((p) => !p.collected).length;

  const tile = (p: SetWithTotals["pieces"][number] | undefined, key: string, slotName?: string) => {
    if (!p) return <span key={key} className="h-8 w-8" aria-hidden />;
    const label = pieceLabel(p, s.name);
    const fresh = pieceIsNew(p);
    const state = fresh ? "newly collected" : p.collected ? "collected" : "missing";
    return (
      <span
        key={key}
        title={`${label}${slotName ? ` · ${slotName}` : p.type ? ` · ${p.type}` : ""} · ${state}`}
        aria-label={`${label}, ${state}`}
        tabIndex={fresh ? 0 : undefined}
        onMouseEnter={() => fresh && onSeePiece(p.pieceKey)}
        onFocus={() => fresh && onSeePiece(p.pieceKey)}
        className={`relative flex h-8 w-8 items-center justify-center rounded-md ${
          p.collected ? "bg-surface-2 ring-1 ring-inset ring-border-strong" : "border border-dashed border-border/80"
        }`}
      >
        <span className={p.collected ? "" : "opacity-30 grayscale"}>
          <GameIcon name={label || p.name || "?"} icon={p.icon} size={26} bare />
        </span>
        {fresh ? (
          <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-accent ring-2 ring-bg-elev" aria-hidden />
        ) : null}
      </span>
    );
  };

  const rest = [
    { label: "Jewelry", list: a.jewelry },
    { label: "Weapons", list: a.weapons },
    { label: "Other", list: a.other },
  ].filter((g) => g.list.length > 0);

  const row = (label: string, cells: ReactNode) => (
    <div key={label} className="flex items-start gap-1">
      <span className="w-14 shrink-0 pt-2 text-[11px] text-fg-subtle">{label}</span>
      <div className="flex min-w-0 flex-1 flex-wrap gap-1">{cells}</div>
    </div>
  );

  return (
    <div className="mt-2.5 space-y-1">
      {ARMOR_WEIGHTS.filter((w) => a.armor.has(w)).map((w) =>
        row(w, ARMOR_SLOTS.map((slot) => tile(a.armor.get(w)?.get(slot), `${w}-${slot}`, `${w} ${slot}`))),
      )}
      {rest.map((g) => row(g.label, g.list.map((p, i) => tile(p, `${g.label}-${i}`))))}
      <p className="mt-2 text-[12px] text-fg-subtle">
        {missing === 0 ? <span className="text-ok">Every piece collected</span> : `${missing} missing`}
        {s.pieces.some((p) => pieceIsNew(p)) ? " · a dot marks a newly collected piece" : ""}
        {" · hover a piece for its name"}
      </p>
    </div>
  );
}

function SetCard({
  set: s,
  mythic,
  openLeads,
  newCount,
  pieceIsNew,
  onSeePiece,
  compact = false,
}: {
  compact?: boolean;
  set: SetWithTotals;
  /** Present when this card is a mythic. Null means the leads were not in the snapshot. */
  mythic: MythicSet | null;
  openLeads: boolean;
  newCount: number;
  pieceIsNew: (p: { isNew: boolean; pieceKey: string }) => boolean;
  onSeePiece: (key: string) => void;
}) {
  const leads = isMythicSet(s);
  const [open, setOpen] = useState(openLeads);
  useEffect(() => {
    if (!openLeads) return;
    setOpen(true);
    document.getElementById(mythicAnchor(s.setId))?.scrollIntoView({ block: "center" });
  }, [openLeads, s.setId]);
  const complete = s.total > 0 && s.collected === s.total;
  const pct = s.total > 0 ? Math.round((s.collected / s.total) * 100) : 0;
  const pieces = s.pieces;

  return (
    <div
      id={leads ? mythicAnchor(s.setId) : undefined}
      className={`rounded-xl border bg-surface/70 ${compact ? "px-3.5 py-3" : "p-4"} transition-colors ${
        complete ? "border-accent/50" : "border-border"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {leads ? (
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
              className="truncate text-left font-medium text-fg hover:text-accent hover:underline"
            >
              {s.name}
            </button>
          ) : s.href ? (
            <Link href={s.href} className="truncate font-medium text-fg hover:text-accent hover:underline">
              {s.name}
            </Link>
          ) : (
            <div className="truncate font-medium text-fg">{s.name}</div>
          )}
          {compact ? null : <div className="mt-0.5 text-xs text-fg-subtle">{s.subcategory ?? s.category}</div>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {newCount > 0 && <NewBang />}
          {complete ? (
            <span className="flex h-6 items-center gap-1 rounded-md border border-accent/40 bg-accent-soft px-1.5 text-xs text-accent">
              <Check className="h-3 w-3" /> Complete
            </span>
          ) : (
            <span className="text-xs text-fg-muted">
              {s.collected}/{s.total}
            </span>
          )}
        </div>
      </div>

      {leads && open ? <MythicComponents mythic={mythic} /> : null}

      {compact ? (
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface-2">
          <div className={`h-full rounded-full ${complete ? "bg-ok" : "bg-accent"}`} style={{ width: `${pct}%` }} />
        </div>
      ) : null}

      {compact ? (
        <SetPieces set={s} pieceIsNew={pieceIsNew} onSeePiece={onSeePiece} />
      ) : null}

      <div
        className={`${compact ? "mt-2" : "mt-3"} grid grid-cols-1 gap-1.5 sm:grid-cols-2 ${
          pieces.length === 0 || compact ? "hidden" : ""
        }`}
      >
        {pieces.map((p, i) => {
          const label = pieceLabel(p, s.name);
          const fresh = pieceIsNew(p);
          return (
            <span
              key={`${p.slot}-${i}`}
              title={`${p.name || label || "Piece"}${p.type && p.type !== p.name ? ` · ${p.type}` : ""} · ${
                fresh ? "newly collected" : p.collected ? "collected" : "missing"
              }`}
              tabIndex={fresh ? 0 : undefined}
              onMouseEnter={() => {
                if (fresh) onSeePiece(p.pieceKey);
              }}
              onFocus={() => {
                if (fresh) onSeePiece(p.pieceKey);
              }}
              className={`flex items-center gap-1.5 rounded-md border px-1.5 py-1 text-xs ${
                p.collected
                  ? "border-accent/40 bg-accent-soft text-fg"
                  : "border-border/70 bg-surface-2/50 text-fg-subtle"
              } ${fresh ? "ring-1 ring-amber-400/70" : ""}`}
            >
              <span className={`relative shrink-0 ${p.collected ? "" : "opacity-40 grayscale"}`}>
                <GameIcon name={label || p.name || "?"} icon={p.icon} size={22} />
                {fresh && (
                  <span className="absolute -right-1.5 -top-1.5">
                    <NewBang />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1 truncate">{label}</span>
              {p.collected ? (
                <Check className="h-3 w-3 shrink-0 text-accent" />
              ) : (
                <Minus className="h-3 w-3 shrink-0 text-fg-subtle/60" />
              )}
            </span>
          );
        })}
      </div>

      {compact ? null : (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}
