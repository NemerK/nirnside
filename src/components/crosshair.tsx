"use client";

import { useEffect } from "react";

/**
 * Crosshair for grids: in any `<table data-crosshair>`, hovering a cell
 * lights its whole row and its whole column (the character above it and the
 * line beside it), so you can see at a glance where you are.
 *
 * One listener per page, installed by each look's shell, so any table opts
 * in with the attribute alone, server-drawn or not. Columns are counted with
 * colSpan, and a full-width group heading lights neither. The look's CSS
 * (crosshair.css) draws `.xh-row` and `.xh-col`.
 */

const ROW = "xh-row";
const COL = "xh-col";
const CELL = "xh-cell";

/** The logical column each cell of a row starts at, counting colSpan. */
function columnOf(cell: HTMLTableCellElement): number {
  let col = 0;
  for (const c of Array.from((cell.parentElement as HTMLTableRowElement).cells)) {
    if (c === cell) return col;
    col += c.colSpan;
  }
  return col;
}

function cellAt(row: HTMLTableRowElement, col: number): HTMLTableCellElement | null {
  let at = 0;
  for (const c of Array.from(row.cells)) {
    if (at === col) return c.colSpan === 1 ? c : null;
    at += c.colSpan;
    if (at > col) return null;
  }
  return null;
}

export function useCrosshair() {
  useEffect(() => {
    let lit: Element[] = [];
    let key = "";

    function clear() {
      for (const el of lit) el.classList.remove(ROW, COL, CELL);
      lit = [];
      key = "";
    }

    function onOver(e: PointerEvent) {
      const cell = (e.target as Element | null)?.closest?.("td, th") as HTMLTableCellElement | null;
      const table = cell?.closest("table[data-crosshair]") as HTMLTableElement | null;
      if (!cell || !table || cell.colSpan > 1) {
        if (lit.length) clear();
        return;
      }
      const row = cell.parentElement as HTMLTableRowElement;
      const col = columnOf(cell);
      const inHead = row.parentElement?.tagName === "THEAD";
      const next = `${row.rowIndex}:${col}`;
      if (next === key) return;
      clear();
      key = next;
      // The row, unless it's the header row (that one only marks the column).
      if (!inHead) {
        for (const c of Array.from(row.cells)) {
          c.classList.add(ROW);
          lit.push(c);
        }
      }
      // The column, unless it's the row's own name column.
      if (col > 0) {
        for (const r of Array.from(table.rows)) {
          const c = cellAt(r, col);
          if (c) {
            c.classList.add(COL);
            lit.push(c);
          }
        }
      }
      cell.classList.add(CELL);
      lit.push(cell);
    }

    function onLeave(e: PointerEvent) {
      const to = e.relatedTarget as Element | null;
      if (!to?.closest?.("table[data-crosshair]")) clear();
    }

    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerout", onLeave);
    return () => {
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onLeave);
      clear();
    };
  }, []);
}
