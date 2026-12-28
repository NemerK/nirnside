"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { fan as fanOut, fanScale } from "@/lib/aether/flight";
import { aether, type Card } from "./engine";

/**
 * The fan: the cards opened lately, laid side by side to choose from, each
 * showing its page as it was left (a still: components/aether/engine.ts).
 * The one chosen grows from where it lies into the page. Arrows step
 * along, Enter opens, Delete puts a card away, Escape closes the fan.
 */
export function AetherFan({ cards, here, onClose, onChoose }: { cards: Card[]; here: string; onClose: () => void; onChoose: (key: string, from: Element) => void }) {
  const [size, setSize] = useState<{ w: number; h: number; stage: number } | null>(null);
  const row = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const measure = () => {
      const box = aether.cardBox();
      if (box) setSize({ w: box.width, h: box.height, stage: window.innerWidth - 64 });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // As large as lets every card show most of itself: the more cards, the smaller each.
  const k = size ? fanScale(cards.length, size.stage, size.w, (window.innerHeight * 0.56) / size.h) : 0.3;
  const lefts = useMemo(() => (size ? fanOut(cards.length, size.stage, size.w * k) : []), [cards.length, size, k]);

  useEffect(() => {
    const buttons = row.current?.querySelectorAll<HTMLElement>(".aether-fan-open");
    buttons?.[buttons.length - 1]?.focus();
    // Only on opening: the newest card is the one in hand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size != null]);

  function onKey(e: React.KeyboardEvent) {
    const buttons = [...(row.current?.querySelectorAll<HTMLElement>(".aether-fan-open") ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      buttons[Math.max(0, Math.min(buttons.length - 1, (at < 0 ? buttons.length - 1 : at) + (e.key === "ArrowLeft" ? -1 : 1)))]?.focus();
    } else if ((e.key === "Delete" || e.key === "Backspace") && at >= 0) {
      e.preventDefault();
      aether.forget(cards[at].key);
    }
  }

  return (
    <div className="aether-fan" role="dialog" aria-modal="true" aria-label="Cards: what you opened lately" onKeyDown={onKey} onClick={(e) => (e.target === e.currentTarget ? onClose() : undefined)}>
      <p className="aether-fan-title aether-title">{cards.length === 0 ? "Nothing is open" : "Lately"}</p>
      {cards.length === 0 ? (
        <p className="aether-fan-empty">Open any part of Nirnside and it lies here as a card, as you left it.</p>
      ) : (
        <div ref={row} className="aether-fan-row" style={size ? { height: size.h * k + 46 } : undefined} onClick={(e) => (e.target === e.currentTarget ? onClose() : undefined)}>
          {size
            ? cards.map((c, i) => (
                <FanCard key={c.key} card={c} current={c.key === here} index={i} count={cards.length} left={lefts[i] ?? 0} k={k} size={size} onChoose={onChoose} />
              ))
            : null}
        </div>
      )}
      <p className="aether-fan-keys">
        <kbd>←</kbd> <kbd>→</kbd> choose · <kbd>Enter</kbd> open · <kbd>Del</kbd> put away · <kbd>Esc</kbd> close
      </p>
    </div>
  );
}

function FanCard({ card, current, index, count, left, k, size, onChoose }: { card: Card; current: boolean; index: number; count: number; left: number; k: number; size: { w: number; h: number }; onChoose: (key: string, from: Element) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  // The card in hand gets its picture at once; the others a frame or two apart, in the order they fan in,
  // so that opening the fan never lays out eight pages in one frame.
  const order = count - 1 - index;
  useLayoutEffect(() => {
    const put = () => host.current?.replaceChildren(aether.picture(card.key));
    if (order === 0) {
      put();
      return;
    }
    const wait = window.setTimeout(put, order * 28);
    return () => window.clearTimeout(wait);
    // The order a card had when the fan opened: a card put away must not make the others draw again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.key]);
  const style = { left, width: size.w * k, zIndex: index + 1, "--i": count - 1 - index } as React.CSSProperties;
  return (
    <div className="aether-fan-card" style={style}>
      <p className="aether-fan-name">
        <span className={`aether-dot aether-app-${card.tint}`} aria-hidden />
        <span className="truncate">{card.name}</span>
        {current ? <span className="text-fg-subtle">· here</span> : null}
        <button type="button" className="aether-fan-away" title={`Put ${card.name} away (Del)`} aria-label={`Put ${card.name} away`} onClick={() => aether.forget(card.key)}>
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </p>
      <div ref={frame} className="aether-fan-frame" style={{ height: size.h * k }}>
        <div ref={host} className="aether-fan-host" style={{ width: size.w, height: size.h, transform: `scale(${k})` }} aria-hidden />
        <button type="button" className="aether-fan-open" aria-label={`Open ${card.name}`} onClick={() => frame.current && onChoose(card.key, frame.current)} />
      </div>
    </div>
  );
}
