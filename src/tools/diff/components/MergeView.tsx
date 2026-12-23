/**
 * The third view: the differences to choose from beside the document they make. Where there is
 * no room for both, they take turns.
 */
import { cn } from "cn";
import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";

import { Button } from "@/components/ui/button";

import { MergeDocument } from "./MergeDocument";
import { MergeList } from "./MergeList";

/** Under this width of the tool area the list and the document take turns */
const NARROW = 640;
/** A list column under this width stacks each row */
const STACK = 500;
/** The list's share when both are on screen, as in DESIGN.md */
const SHARE = 0.56;

type ListProps = ComponentProps<typeof MergeList>;
type DocumentProps = ComponentProps<typeof MergeDocument>;

type Props = Omit<ListProps, "active" | "onActive" | "stacked"> &
  Pick<DocumentProps, "merged" | "onCopy" | "onDownload"> & {
    /** The document takes the whole view */
    open: boolean;
    onOpen: (open: boolean) => void;
  };

export function MergeView({ merged, onCopy, onDownload, open, onOpen, ...list }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  // Which difference the list is on; a new comparison has none yet
  const [on, setOn] = useState<{ changes: ListProps["changes"]; index: number } | null>(null);
  const active = on?.changes === list.changes ? on.index : null;
  const { t, lang, changes, take, stale, mobile, jump } = list;

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth);
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Stepping through the differences brings the document along, also while the list is away
  const [stepped, setStepped] = useState(jump?.stamp);
  if (jump && jump.stamp !== stepped) {
    setStepped(jump.stamp);
    setOn({ changes, index: jump.index });
  }

  const narrow = mobile || (width > 0 && width < NARROW);
  const listWidth = narrow ? width : width * SHARE;
  const choose = (index: number, target: boolean) => {
    setOn({ changes, index });
    list.onChoose(index, target);
  };

  const listElement = (
    <MergeList
      {...list}
      onChoose={choose}
      active={active}
      onActive={(index) => setOn({ changes, index })}
      stacked={listWidth < STACK}
    />
  );
  const documentElement = (
    <MergeDocument
      merged={merged}
      changes={changes}
      take={take}
      active={active}
      onExpand={narrow ? undefined : () => onOpen(!open)}
      expanded={open}
      onCopy={onCopy}
      onDownload={onDownload}
      stale={stale}
      t={t}
      lang={lang}
    />
  );
  /** Both stay mounted, so each keeps its place; the one out of view fades out */
  const turn = (shown: boolean) =>
    cn(
      "absolute inset-0 transition-[opacity,visibility] duration-(--duration-slow) ease-out",
      !shown && "invisible opacity-0",
    );

  return (
    <div ref={root} className="appear flex min-h-0 flex-1 flex-col">
      {narrow ? (
        <>
          <div className="relative min-h-0 flex-1">
            <div className={turn(!open)}>{listElement}</div>
            <div className={turn(open)}>{documentElement}</div>
          </div>
          <div className="shrink-0 border-t p-2">
            <Button variant="outline" className="w-full" onClick={() => onOpen(!open)}>
              {open ? t.backToDifferences : t.seeMerged}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex min-h-0 flex-1">
          <div
            inert={open}
            className={cn(
              "min-h-0 shrink-0 overflow-hidden transition-[flex-basis,visibility] duration-(--duration-panel) ease-drawer motion-reduce:transition-none",
              open && "invisible",
            )}
            style={{ flexBasis: open ? 0 : listWidth }}
          >
            {/* Its own width holds while the column closes, so nothing in it reflows */}
            <div className="h-full border-r" style={{ width: listWidth }}>
              {listElement}
            </div>
          </div>
          <div className="min-h-0 min-w-0 flex-1">{documentElement}</div>
        </div>
      )}
    </div>
  );
}
