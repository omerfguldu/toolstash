/** Renders only the rows in view. Rows must all have the same height. */
import { useEffect, useState, type RefObject } from "react";

const EXTRA = 12;

export function useRowWindow(
  scroller: RefObject<HTMLElement | null>,
  count: number,
  height: number,
) {
  const [box, setBox] = useState({ top: 0, view: 800 });

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const read = () => setBox({ top: el.scrollTop, view: el.clientHeight });
    read();
    el.addEventListener("scroll", read, { passive: true });
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", read);
      observer.disconnect();
    };
  }, [scroller]);

  const start = Math.max(0, Math.min(count, Math.floor(box.top / height)) - EXTRA);
  const end = Math.min(count, Math.ceil((box.top + box.view) / height) + EXTRA);
  return { start, end, before: start * height, after: (count - end) * height };
}
