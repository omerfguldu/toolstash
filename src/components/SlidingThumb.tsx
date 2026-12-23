import { useLayoutEffect, useRef } from "react";

interface Props {
  /** Finds the selected item inside the thumb's parent, which has to be positioned */
  selector: string;
  className: string;
}

/** A highlight that lies behind the selected item and slides when the selection moves */
export function SlidingThumb({ selector, className }: Props) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const thumb = ref.current;
    const box = thumb?.parentElement;
    if (!thumb || !box) return;
    let placed = "";

    // `slide` is false for a resize: the highlight stays glued to its item instead of chasing it
    const place = (slide: boolean) => {
      const item = box.querySelector<HTMLElement>(selector);
      // Nothing selected, or the whole tool is hidden
      if (!item?.offsetWidth) {
        placed = "";
        delete thumb.dataset.shown;
        delete thumb.dataset.slide;
        return;
      }
      // Offsets, not rectangles: a press or a sliding parent must not move the measurement
      let x = 0;
      let y = 0;
      let node: HTMLElement | null = item;
      while (node && node !== box) {
        x += node.offsetLeft;
        y += node.offsetTop;
        node = node.offsetParent as HTMLElement | null;
      }
      const next = `${x} ${y} ${item.offsetWidth} ${item.offsetHeight}`;
      if (next === placed) return;
      const animate = slide && placed !== "";
      placed = next;
      if (!animate) delete thumb.dataset.slide;
      thumb.style.translate = `${x}px ${y}px`;
      thumb.style.width = `${item.offsetWidth}px`;
      thumb.style.height = `${item.offsetHeight}px`;
      thumb.dataset.shown = "";
      if (!animate) {
        // Reading the layout applies the position before sliding is switched back on
        void thumb.offsetWidth;
        thumb.dataset.slide = "";
      }
    };

    place(false);
    const selection = new MutationObserver(() => place(true));
    selection.observe(box, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-pressed", "data-active"],
    });
    const size = new ResizeObserver(() => place(false));
    size.observe(box);
    for (const child of box.children) if (child !== thumb) size.observe(child);
    return () => {
      selection.disconnect();
      size.disconnect();
    };
  }, [selector]);

  return <span ref={ref} aria-hidden="true" className={`sliding-thumb ${className}`} />;
}
