"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, ImagePlus, Pause, Play, Star, Trash2, X } from "lucide-react";
import "@/app/gallery.css";
import { PICTURE_MAX_BYTES, placeKey, sortPictures, type GalleryKind, type GallerySort, type Picture } from "@/lib/gallery/rules";
import type { GallerySpace } from "@/lib/gallery/subject";

/**
 * The gallery, as every look shows it (lib/gallery/rules.ts says what it
 * is). With a `space` it is that character's or house's own; with none it
 * is the wall of the whole account. One component draws both, so a picture
 * is starred, captioned and placed the same way wherever it is met.
 *
 * Pictures are added by dropping files on it or choosing them. The browser
 * makes each one's small copy for the wall, because the app ships nothing
 * that can resize an image; a picture that has none yet gets one the first
 * time it is seen here.
 */

const src = (p: Pick<Picture, "id" | "thumb">, small: boolean) => `/api/gallery/picture/${p.id}${small ? `?small=1${p.thumb ? "&t=1" : ""}` : ""}`;

/** A picture's small copy: 720 across at most, as WebP. Null where the browser cannot read the file. */
async function smallCopy(file: Blob): Promise<{ blob: Blob; width: number; height: number } | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 720 / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.82));
    return blob ? { blob, ...size } : null;
  } catch {
    return null;
  }
}

const SORTS: { id: GallerySort; label: string }[] = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "starred", label: "Starred first" },
  { id: "mine", label: "My order" },
];

export function Gallery({ space, initial, spaces: givenSpaces, covers: givenCovers }: { space: GallerySpace | null; initial?: Picture[]; spaces?: GallerySpace[]; covers?: Record<string, string> }) {
  const [pictures, setPictures] = useState<Picture[] | null>(initial ?? null);
  const [spaces, setSpaces] = useState<GallerySpace[]>(givenSpaces ?? []);
  const [covers, setCovers] = useState<Record<string, string>>(givenCovers ?? {});
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [starred, setStarred] = useState(false);
  const [where, setWhere] = useState("");
  const [offWall, setOffWall] = useState(false);
  const [sort, setSort] = useState<GallerySort>("newest");
  const [open, setOpen] = useState<string | null>(null);
  /** The pictures the viewer steps through: those shown when it was opened, so that starring one or taking it off the wall does not shut it. */
  const [openList, setOpenList] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const here = space ? placeKey(space.kind, space.id) : null;
  const listUrl = space ? `/api/gallery?kind=${space.kind}&owner=${encodeURIComponent(space.id)}` : "/api/gallery?all=1";

  // Opened without its pictures (a window over another page): ask for them.
  useEffect(() => {
    if (initial) return;
    let gone = false;
    fetch(listUrl)
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as { pictures?: Picture[]; spaces?: GallerySpace[]; covers?: Record<string, string>; error?: string } | null;
        if (gone) return;
        if (!res.ok || !body?.pictures) return setError(body?.error ?? "Could not open this gallery.");
        setPictures(body.pictures);
        setSpaces(body.spaces ?? []);
        setCovers(body.covers ?? {});
      })
      .catch(() => (gone ? undefined : setError("Could not open this gallery.")));
    return () => {
      gone = true;
    };
  }, [initial, listUrl]);

  const nameOf = useMemo(() => new Map(spaces.map((s) => [placeKey(s.kind, s.id), s.name])), [spaces]);
  const shown = useMemo(() => {
    const list = (pictures ?? []).filter((p) => (!starred || p.star) && (!where || p.places.includes(where)) && (space ? true : offWall ? !p.onWall : p.onWall));
    return sortPictures(list, sort);
  }, [pictures, starred, where, offWall, sort, space]);
  const hidden = useMemo(() => (space ? 0 : (pictures ?? []).filter((p) => !p.onWall).length), [pictures, space]);

  const put = useCallback((next: Picture) => setPictures((list) => (list ?? []).map((p) => (p.id === next.id ? { ...next, position: p.position } : p))), []);

  /** Tell the library something about a picture, and show its answer. */
  const change = useCallback(
    async (id: string, body: Record<string, unknown>) => {
      setError(null);
      const res = await fetch(`/api/gallery/picture/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
      const answer = (await res?.json().catch(() => null)) as { picture?: Picture; error?: string } | null;
      if (!res?.ok || !answer?.picture) return setError(answer?.error ?? "Could not change that picture.");
      const next = answer.picture;
      const cover = body.cover as { kind: GalleryKind; id: string; on: boolean } | undefined;
      const place = body.place as { kind: GalleryKind; id: string; on: boolean } | undefined;
      setCovers((c) => {
        const out = { ...c };
        if (cover) {
          if (cover.on) out[placeKey(cover.kind, cover.id)] = id;
          else delete out[placeKey(cover.kind, cover.id)];
        }
        if (place && !place.on && out[placeKey(place.kind, place.id)] === id) delete out[placeKey(place.kind, place.id)];
        return out;
      });
      // Taken out of the space that is open: it is no longer one of its pictures.
      if (here && !next.places.includes(here)) {
        setPictures((list) => (list ?? []).filter((p) => p.id !== id));
        setOpen(null);
      } else put(next);
    },
    [here, put],
  );

  const remove = useCallback(async (id: string) => {
    const res = await fetch(`/api/gallery/picture/${id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) return setError("Could not delete that picture.");
    setPictures((list) => (list ?? []).filter((p) => p.id !== id));
    setCovers((c) => Object.fromEntries(Object.entries(c).filter(([, v]) => v !== id)));
  }, []);

  /** Add the files chosen or dropped, one after another, each with its small copy. */
  const add = useCallback(
    async (files: File[]) => {
      const images = files.filter((f) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(f.name));
      if (images.length === 0) return;
      setError(null);
      const refused: string[] = [];
      for (let i = 0; i < images.length; i++) {
        const file = images[i];
        setAdding(`Adding ${i + 1} of ${images.length}`);
        if (file.size > PICTURE_MAX_BYTES) {
          refused.push(`${file.name} is over ${PICTURE_MAX_BYTES / 1024 / 1024} MB.`);
          continue;
        }
        const small = await smallCopy(file);
        const form = new FormData();
        form.set("photo", file);
        form.set("modified", String(file.lastModified || ""));
        if (small) {
          form.set("thumb", new File([small.blob], "small.webp", { type: "image/webp" }));
          form.set("width", String(small.width));
          form.set("height", String(small.height));
        }
        if (space) {
          form.set("kind", space.kind);
          form.set("owner", space.id);
        }
        const res = await fetch("/api/gallery", { method: "POST", body: form }).catch(() => null);
        const answer = (await res?.json().catch(() => null)) as { picture?: Picture; error?: string } | null;
        if (!res?.ok || !answer?.picture) refused.push(`${file.name}: ${answer?.error ?? "could not be saved."}`);
        else {
          const next = answer.picture;
          setPictures((list) => [next, ...(list ?? []).filter((p) => p.id !== next.id)]);
        }
      }
      setAdding(null);
      if (refused.length > 0) setError(refused.slice(0, 3).join(" ") + (refused.length > 3 ? ` And ${refused.length - 3} more.` : ""));
    },
    [space],
  );

  // A picture that has no small copy yet (one from before the library) gets one, one at a time, while the gallery is open.
  const healed = useRef(new Set<string>());
  useEffect(() => {
    const next = (pictures ?? []).find((p) => !p.thumb && !healed.current.has(p.id));
    if (!next) return;
    healed.current.add(next.id);
    let gone = false;
    void (async () => {
      const blob = await fetch(src(next, false)).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
      const small = blob ? await smallCopy(blob) : null;
      if (!small || gone) return;
      const res = await fetch(`/api/gallery/picture/${next.id}`, { method: "PUT", body: small.blob }).catch(() => null);
      if (res?.ok && !gone) setPictures((list) => (list ?? []).map((p) => (p.id === next.id ? { ...p, thumb: true, width: p.width ?? small.width, height: p.height ?? small.height } : p)));
    })();
    return () => {
      gone = true;
    };
  }, [pictures]);

  // In a space, in the player's own order, a picture is dragged to where it should stand.
  const dragged = useRef<string | null>(null);
  const canOrder = !!space && sort === "mine" && !starred;
  const dropOn = (target: string) => {
    const from = dragged.current;
    dragged.current = null;
    if (!space || !from || from === target) return;
    const ids = shown.map((p) => p.id).filter((id) => id !== from);
    ids.splice(ids.indexOf(target), 0, from);
    setPictures((list) => (list ?? []).map((p) => ({ ...p, position: ids.indexOf(p.id) < 0 ? p.position : ids.indexOf(p.id) })));
    void fetch("/api/gallery/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: space.kind, owner: space.id, ids }) });
  };

  const chip = (on: boolean) => `inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 text-[13px] ${on ? "border-accent bg-accent-soft text-fg" : "border-border text-fg-muted hover:text-fg"}`;
  const viewing = useMemo(() => {
    const byId = new Map((pictures ?? []).map((p) => [p.id, p]));
    return openList.map((id) => byId.get(id)).filter((p): p is Picture => p != null);
  }, [openList, pictures]);
  const openIndex = open ? viewing.findIndex((p) => p.id === open) : -1;

  return (
    <div
      className={`nirn-gal ${over ? "nirn-gal-over" : ""}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(false);
        void add([...e.dataTransfer.files]);
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={chip(!starred && !offWall)} aria-pressed={!starred && !offWall} onClick={() => (setStarred(false), setOffWall(false))}>
          All <span className="tabular-nums text-fg-subtle">{(pictures ?? []).filter((p) => space || p.onWall).length}</span>
        </button>
        <button type="button" className={chip(starred)} aria-pressed={starred} onClick={() => (setStarred(true), setOffWall(false))}>
          <Star className="h-3.5 w-3.5" aria-hidden /> Starred <span className="tabular-nums text-fg-subtle">{(pictures ?? []).filter((p) => p.star && (space || p.onWall)).length}</span>
        </button>
        {hidden > 0 ? (
          <button type="button" className={chip(offWall)} aria-pressed={offWall} onClick={() => (setOffWall(true), setStarred(false))} title="Pictures you chose not to show on the wall">
            Off the wall <span className="tabular-nums text-fg-subtle">{hidden}</span>
          </button>
        ) : null}
        {!space && spaces.length > 0 ? (
          <select className="nirn-gal-select" value={where} onChange={(e) => setWhere(e.target.value)} aria-label="Whose pictures">
            <option value="">Everyone and everywhere</option>
            <optgroup label="Characters">
              {spaces.filter((s) => s.kind === "character").map((s) => (
                <option key={s.id} value={placeKey(s.kind, s.id)}>
                  {s.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Houses">
              {spaces.filter((s) => s.kind === "house").map((s) => (
                <option key={s.id} value={placeKey(s.kind, s.id)}>
                  {s.name}
                </option>
              ))}
            </optgroup>
          </select>
        ) : null}
        <select className="nirn-gal-select" value={sort} onChange={(e) => setSort(e.target.value as GallerySort)} aria-label="Order">
          {SORTS.filter((s) => s.id !== "mine" || space).map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <span className="ml-auto flex items-center gap-3">
          {adding ? <span className="text-[13px] text-fg-muted">{adding}</span> : null}
          <button type="button" className="inline-flex min-h-[36px] items-center gap-2 rounded-lg bg-accent px-3.5 text-[14px] font-semibold text-accent-fg hover:brightness-110" onClick={() => input.current?.click()} aria-busy={adding != null}>
            <ImagePlus className="h-4 w-4" aria-hidden /> Add pictures
          </button>
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onChange={(e) => (void add([...(e.target.files ?? [])]), (e.target.value = ""))} />
        </span>
      </div>
      {canOrder ? <p className="mt-2 text-[13px] text-fg-muted">Drag a picture to where it should stand.</p> : null}
      {error ? (
        <p className="mt-3 rounded-lg border border-danger/40 px-3 py-2 text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {pictures == null ? (
        <p className="mt-6 text-fg-muted">Opening…</p>
      ) : shown.length === 0 ? (
        <div className="nirn-gal-empty">
          <ImagePlus className="h-7 w-7" aria-hidden />
          <p className="text-[15px] text-fg">{pictures.length === 0 ? (space ? `No pictures of ${space.name} yet` : "No pictures yet") : "Nothing matches"}</p>
          <p className="max-w-[46ch] text-[13px] text-fg-muted">
            {pictures.length === 0 ? "Drop pictures here, or choose them with Add pictures. They stay on this computer." : "Change what is shown above to see the others."}
          </p>
        </div>
      ) : (
        <ul className="nirn-gal-grid">
          {shown.map((p) => (
            <li
              key={p.id}
              draggable={canOrder}
              onDragStart={canOrder ? () => (dragged.current = p.id) : undefined}
              onDragOver={canOrder ? (e) => e.preventDefault() : undefined}
              onDrop={canOrder ? (e) => (e.preventDefault(), e.stopPropagation(), dropOn(p.id)) : undefined}
            >
              <button type="button" className="nirn-gal-tile" onClick={() => (setOpenList(shown.map((x) => x.id)), setOpen(p.id))} aria-label={p.caption ? `Open: ${p.caption}` : "Open picture"}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src(p, true)} alt={p.caption} loading="lazy" decoding="async" draggable={false} />
                {p.star ? <Star className="nirn-gal-star" aria-label="Starred" /> : null}
                {here && covers[here] === p.id ? <span className="nirn-gal-badge">Cover</span> : null}
                {!here && p.places.length > 0 ? <span className="nirn-gal-badge">{nameOf.get(p.places[0]) ?? "Placed"}{p.places.length > 1 ? ` +${p.places.length - 1}` : ""}</span> : null}
              </button>
              {p.caption ? <p className="nirn-gal-caption">{p.caption}</p> : null}
            </li>
          ))}
        </ul>
      )}

      {openIndex >= 0 ? (
        <Viewer
          key="viewer"
          list={viewing}
          index={openIndex}
          spaces={spaces}
          covers={covers}
          nameOf={nameOf}
          onStep={(i) => setOpen(viewing[i]?.id ?? null)}
          onClose={() => setOpen(null)}
          onChange={change}
          onDelete={(id) => {
            const next = viewing[openIndex + 1] ?? viewing[openIndex - 1] ?? null;
            setOpen(next?.id ?? null);
            void remove(id);
          }}
        />
      ) : null}
    </div>
  );
}

/** One picture, large: step with the arrows, play them as a slideshow, and say everything about it at the side. */
function Viewer({
  list,
  index,
  spaces,
  covers,
  nameOf,
  onStep,
  onClose,
  onChange,
  onDelete,
}: {
  list: Picture[];
  index: number;
  spaces: GallerySpace[];
  covers: Record<string, string>;
  nameOf: Map<string, string>;
  onStep: (index: number) => void;
  onClose: () => void;
  onChange: (id: string, body: Record<string, unknown>) => Promise<void>;
  onDelete: (id: string) => void;
}) {
  const p = list[index];
  const [playing, setPlaying] = useState(false);
  const [sure, setSure] = useState(false);
  const [caption, setCaption] = useState(p.caption);
  const [was, setWas] = useState(p.id);
  if (was !== p.id) {
    setWas(p.id);
    setCaption(p.caption);
    setSure(false);
  }
  const step = useCallback((by: number) => onStep((index + by + list.length) % list.length), [index, list.length, onStep]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement | null)?.tagName ?? "");
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (typing) return;
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === " ") {
        e.preventDefault();
        setPlaying((v) => !v);
      } else if (e.key === "s" || e.key === "S") void onChange(p.id, { star: !p.star });
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onChange, onClose, p.id, p.star, step]);

  useEffect(() => {
    if (!playing || list.length < 2) return;
    const next = window.setTimeout(() => step(1), 4500);
    return () => window.clearTimeout(next);
  }, [playing, step, list.length, index]);

  const split = (key: string) => ({ kind: key.slice(0, key.indexOf(":")) as GalleryKind, id: key.slice(key.indexOf(":") + 1) });
  const free = spaces.filter((s) => !p.places.includes(placeKey(s.kind, s.id)));
  const row = "flex min-h-[36px] w-full items-center justify-between gap-3 rounded-lg border border-border px-3 text-[13.5px] text-fg hover:border-border-strong";

  // On the body: it covers the whole window whatever it was opened from (a window over the page holds its own corner).
  // It only ever opens on a click, long after the page was taken over from the server.
  return createPortal(
    <div className="nirn-gal-viewer" role="dialog" aria-modal="true" aria-label="Picture">
      <div className="nirn-gal-stage" onClick={(e) => (e.target === e.currentTarget ? onClose() : undefined)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={p.id} src={src(p, false)} alt={p.caption} />
        {list.length > 1 ? (
          <>
            <button type="button" className="nirn-gal-step left" onClick={() => step(-1)} aria-label="The picture before (←)">
              <ChevronLeft className="h-6 w-6" aria-hidden />
            </button>
            <button type="button" className="nirn-gal-step right" onClick={() => step(1)} aria-label="The next picture (→)">
              <ChevronRight className="h-6 w-6" aria-hidden />
            </button>
          </>
        ) : null}
      </div>
      <aside className="nirn-gal-side">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] tabular-nums text-fg-muted">
            {index + 1} of {list.length}
          </span>
          <span className="flex items-center gap-1">
            {list.length > 1 ? (
              <button type="button" className="nirn-gal-icon" onClick={() => setPlaying((v) => !v)} aria-pressed={playing} title="Slideshow (Space)">
                {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
              </button>
            ) : null}
            <button type="button" className="nirn-gal-icon" onClick={onClose} title="Close (Esc)" aria-label="Close">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </span>
        </div>

        <label className="mt-3 block text-[12.5px] text-fg-muted">
          Caption
          <textarea
            className="mt-1 block w-full resize-none rounded-lg border border-border bg-transparent px-3 py-2 text-[14px] text-fg outline-none focus:border-accent"
            rows={3}
            maxLength={280}
            value={caption}
            placeholder="Say something about it"
            onChange={(e) => setCaption(e.target.value)}
            onBlur={() => (caption.trim() !== p.caption ? void onChange(p.id, { caption }) : undefined)}
          />
        </label>
        <p className="mt-2 text-[13px] text-fg-muted" suppressHydrationWarning>
          Taken {new Date(p.takenAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}
          {p.width && p.height ? ` · ${p.width} × ${p.height}` : ""}
        </p>

        <div className="mt-4 flex flex-col gap-2">
          <button type="button" className={row} aria-pressed={p.star} onClick={() => void onChange(p.id, { star: !p.star })}>
            <span className="flex items-center gap-2">
              <Star className={`h-4 w-4 ${p.star ? "fill-current text-accent" : ""}`} aria-hidden /> {p.star ? "Starred" : "Star it"}
            </span>
            <kbd className="text-[11px] text-fg-subtle">S</kbd>
          </button>
          <button type="button" className={row} aria-pressed={p.onWall} onClick={() => void onChange(p.id, { onWall: !p.onWall })} title="The wall is the gallery of the whole account">
            <span>Show on the wall</span>
            <span className={p.onWall ? "text-ok" : "text-fg-subtle"}>{p.onWall ? "Yes" : "No"}</span>
          </button>
        </div>

        <p className="mt-5 text-[12.5px] text-fg-muted">Placed in</p>
        <ul className="mt-1.5 flex flex-col gap-1.5">
          {p.places.map((key) => {
            const cover = covers[key] === p.id;
            return (
              <li key={key} className="flex items-center gap-1.5">
                <span className="min-w-0 flex-1 truncate rounded-lg border border-border px-3 py-1.5 text-[13.5px] text-fg">{nameOf.get(key) ?? "Someone no longer here"}</span>
                <button type="button" className={`nirn-gal-pill ${cover ? "on" : ""}`} aria-pressed={cover} onClick={() => void onChange(p.id, { cover: { ...split(key), on: !cover } })} title={cover ? "This is the cover" : "Make this the cover"}>
                  Cover
                </button>
                <button type="button" className="nirn-gal-icon" onClick={() => void onChange(p.id, { place: { ...split(key), on: false } })} title="Take it out of here (the picture is kept)" aria-label={`Take it out of ${nameOf.get(key) ?? "here"}`}>
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </li>
            );
          })}
          {p.places.length === 0 ? <li className="text-[13px] text-fg-subtle">Nowhere yet: it is only on the wall.</li> : null}
        </ul>
        {free.length > 0 ? (
          <select
            className="nirn-gal-select mt-2 w-full"
            value=""
            aria-label="Place it somewhere else too"
            onChange={(e) => {
              if (e.target.value) void onChange(p.id, { place: { ...split(e.target.value), on: true } });
            }}
          >
            <option value="">Place it with…</option>
            <optgroup label="Characters">
              {free.filter((s) => s.kind === "character").map((s) => (
                <option key={s.id} value={placeKey(s.kind, s.id)}>
                  {s.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Houses">
              {free.filter((s) => s.kind === "house").map((s) => (
                <option key={s.id} value={placeKey(s.kind, s.id)}>
                  {s.name}
                </option>
              ))}
            </optgroup>
          </select>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-2 pt-5">
          <a className="text-[13px] text-fg-muted underline-offset-2 hover:text-fg hover:underline" href={src(p, false)} target="_blank" rel="noreferrer" data-no-flight>
            Open the original
          </a>
          {sure ? (
            <button type="button" className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-danger px-3 text-[13px] font-semibold text-white" onClick={() => onDelete(p.id)}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete for good
            </button>
          ) : (
            <button type="button" className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-border px-3 text-[13px] text-fg-muted hover:text-danger" onClick={() => setSure(true)}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
            </button>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
