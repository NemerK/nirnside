"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

function noopSubscribe(): () => void {
  return () => {};
}

/** How long a window takes to go (motion.css, `nirn-window-out`). */
const LEAVE_MS = 150;

const CloseContext = createContext<(() => void) | null>(null);

/**
 * For a button inside a window that closes it ("Got it", "Cancel"): the
 * window then goes the way it goes for Escape and its own cross, instead of
 * vanishing. Outside a window it answers null.
 */
export function useCloseModal(): (() => void) | null {
  return useContext(CloseContext);
}

export function Modal({
  title,
  onClose,
  children,
  maxWidthClass = "max-w-lg",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}) {
  const [leaving, setLeaving] = useState(false);
  const closing = useRef(false);
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  }, [onClose]);

  // Closing takes its way out first (a moment; none with reduced motion), then tells whoever opened it.
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      latest.current();
      return;
    }
    setLeaving(true);
    window.setTimeout(() => latest.current(), LEAVE_MS);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [close]);

  // The portal needs document.body, so the dialog mounts only in the browser.
  // Reading this through useSyncExternalStore keeps server and first client
  // render identical (both null), which avoids a hydration mismatch when a
  // page opens with the dialog already open.
  const inBrowser = useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (!inBrowser) return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto p-4 sm:items-center" data-leaving={leaving ? "" : undefined}>
      <button
        type="button"
        aria-label="Close"
        className="nirn-veil absolute inset-0 bg-black/60"
        onClick={close}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={`nirn-window relative z-[81] my-8 w-full ${maxWidthClass} rounded-xl border border-border bg-bg-elev shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <h2 id="modal-title" className="text-lg font-semibold text-fg">
            {title}
          </h2>
          <button
            type="button"
            onClick={close}
            className="rounded-md p-1 text-fg-subtle hover:bg-surface-2 hover:text-fg"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4">
          <CloseContext.Provider value={close}>{children}</CloseContext.Provider>
        </div>
      </div>
    </div>,
    document.body,
  );
}
