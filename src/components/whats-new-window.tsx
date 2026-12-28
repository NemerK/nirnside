"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Modal, useCloseModal } from "./modal";
import { isUpdating } from "@/lib/ui/updating";
import { newsByDay, newsDayLabel, type NewsItem } from "@/lib/whats-new/since";

/** After the page has settled: a window that opens with the page still arriving is one more thing moving. */
const OPEN_AFTER_MS = 700;

/** The entries under their days. */
export function NewsList({ items }: { items: NewsItem[] }) {
  return (
    <div className="space-y-4">
      {newsByDay(items).map((day) => (
        <section key={day.date}>
          <h3 className="text-xs text-fg-subtle">{newsDayLabel(day.date)}</h3>
          <ul className="mt-1.5 space-y-2.5">
            {day.items.map((it) => (
              <li key={`${it.date}|${it.title}`} className="border-l-2 border-accent/50 pl-3">
                <p className="text-sm font-medium text-fg">{it.title}</p>
                {it.text ? <p className="mt-0.5 text-[13px] leading-snug text-fg-muted">{it.text}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/**
 * The window itself: a lead line, the entries, and one button. `since` is
 * true when it opened by itself with what came since the last visit, and
 * false when the player asked to read the list (Settings).
 */
export function WhatsNewWindow({ items, since, onClose }: { items: NewsItem[]; since: boolean; onClose: () => void }) {
  return (
    <Modal title="What's new" onClose={onClose} maxWidthClass="max-w-xl">
      <p className="text-sm text-fg-muted">
        {since
          ? items.length === 1
            ? "One thing changed in Nirnside since you were last here."
            : `${items.length} things changed in Nirnside since you were last here.`
          : "What changed in Nirnside, newest first."}
      </p>
      <div className="mt-4 max-h-[55vh] overflow-y-auto pr-1" data-whats-new>
        <NewsList items={items} />
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        {since ? (
          <a href="/setup?s=about#whatsNew" onClick={onClose} className="text-xs text-fg-subtle underline underline-offset-2 hover:text-fg">
            Do not show this after updates
          </a>
        ) : (
          <span />
        )}
        <CloseButton label={since ? "Got it" : "Close"} />
      </div>
    </Modal>
  );
}

/** The window's one button: it closes the window the way the window closes itself. */
function CloseButton({ label }: { label: string }) {
  const close = useCloseModal();
  return (
    <button
      type="button"
      autoFocus
      onClick={() => close?.()}
      className="inline-flex items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-3.5 py-1.5 text-sm font-medium text-accent hover:bg-accent hover:text-accent-fg"
    >
      {label}
    </button>
  );
}

/**
 * In every look's frame (through `Live`): opens once, a moment after the
 * window, with what came since the player was last here, and remembers the
 * newest entry when it is closed. With nothing to show it only remembers
 * (`items` empty), so a new install does not get a history it never lived.
 *
 * Remembering is on closing, not on showing: a window shut with this still
 * open shows it again next time.
 */
export function WhatsNewOnOpen({ items, newest }: { items: NewsItem[]; newest: string }) {
  const [open, setOpen] = useState(false);
  const done = useRef(false);

  const remember = useCallback(() => {
    if (done.current) return;
    done.current = true;
    fetch("/api/whats-new", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seen: newest }) }).catch(() => {
      // Not remembered: it shows again next time, which is the lesser harm.
      done.current = false;
    });
  }, [newest]);

  useEffect(() => {
    if (done.current) return;
    if (items.length === 0) {
      remember();
      return;
    }
    // Not over the update screen: the window is about to reload, and shows this then.
    const timer = window.setTimeout(() => {
      if (!isUpdating() && !done.current) setOpen(true);
    }, OPEN_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [items.length, remember]);

  const close = useCallback(() => {
    setOpen(false);
    remember();
  }, [remember]);

  if (!open || items.length === 0) return null;
  return <WhatsNewWindow items={items} since onClose={close} />;
}
