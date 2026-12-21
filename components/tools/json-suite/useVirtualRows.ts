"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * Windowing for fixed-height rows inside a scroll container: returns the slice
 * of rows that is visible (plus `overscan`) so only those need to be rendered.
 * `offset` is the distance from the top of the scroller to the first row.
 */
export function useVirtualRows(
  scrollRef: RefObject<HTMLElement | null>,
  count: number,
  rowHeight: number,
  offset = 0,
  overscan = 24,
) {
  const [box, setBox] = useState({ top: 0, height: 800 });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      setBox((b) => {
        const top = el.scrollTop;
        // A detached or hidden scroller reports 0; keep the last real height instead of rendering nothing.
        const height = el.clientHeight || b.height;
        return b.top === top && b.height === height ? b : { top, height };
      });
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    el.addEventListener("scroll", schedule, { passive: true });
    const ro = new ResizeObserver(schedule);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", schedule);
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [scrollRef]);

  const start = Math.max(0, Math.floor((box.top - offset) / rowHeight) - overscan);
  const end = Math.min(count, Math.ceil((box.top + box.height - offset) / rowHeight) + overscan);
  return { start, end: Math.max(start, end) };
}
