/** The merged document: read-only, with the lines taken from the target marked. */
import { cn } from "cn";
import { DownloadIcon, Maximize2Icon, Minimize2Icon } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";

import { CopyButton } from "@/components/CopyButton";
import { Button } from "@/components/ui/button";
import { useRowWindow } from "@/components/useRowWindow";
import { valueColour } from "@/components/valueColour";
import { fill, formatBytes, formatNumber, type Lang } from "@/lib/i18n";

import type { Merged, MergedLine } from "../engine/merge";
import type { Change } from "../engine/rows";
import type { DiffStrings } from "../strings";
import { SIGN, TINT } from "../summary";

/** Beyond this many lines only those in view are drawn, and none of them wraps */
const LARGE = 1500;
const LINE = 21;

const NAMES = { add: "added", rem: "removed", chg: "changed", mov: "moved" } as const;

interface Props {
  merged: Merged | null;
  changes: Change[];
  take: ReadonlySet<number>;
  /** The difference to keep in view */
  active: number | null;
  /** Absent where the list and the document take turns */
  onExpand?: () => void;
  expanded: boolean;
  onCopy: () => Promise<boolean>;
  onDownload: () => void;
  /** The result on screen is older than the inputs */
  stale: boolean;
  t: DiffStrings;
  lang: Lang;
}

export function MergeDocument({
  merged,
  changes,
  take,
  active,
  onExpand,
  expanded,
  onCopy,
  onDownload,
  stale,
  t,
  lang,
}: Props) {
  const scroller = useRef<HTMLElement>(null);
  const lines = merged?.lines ?? [];
  // A line that only says what was taken out has no number
  const numbers = useMemo(() => {
    let no = 0;
    return (merged?.lines ?? []).map((line) => (line.gone ? null : ++no));
  }, [merged]);
  const large = lines.length > LARGE;
  const view = useRowWindow(scroller, large ? lines.length : 0, LINE);
  const from = large ? view.start : 0;
  const drawn = large ? lines.slice(view.start, view.end) : lines;

  // What the ring goes around is read as the document arrives, not as choices change
  const context = useRef({ changes, take });
  useEffect(() => {
    context.current = { changes, take };
  });

  useEffect(() => {
    const box = scroller.current;
    if (active === null || !merged || !box) return;
    const place = merged.places[active];
    if (place === undefined) return;
    const at = Math.min(place, merged.lines.length - 1);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let tries = 0;
    let frame = 0;
    const show = () => {
      const line = box.querySelector<HTMLElement>(`[data-line="${at}"]`);
      const top = line ? line.offsetTop : at * LINE;
      // A line already in view stays where it is
      if (top < box.scrollTop + LINE || top > box.scrollTop + box.clientHeight - 3 * LINE) {
        const near = !large || Math.abs(top - box.scrollTop) < box.clientHeight * 2;
        box.scrollTo({
          top: top - box.clientHeight / 3,
          behavior: calm || !near ? "auto" : "smooth",
        });
      }
      if (!line) {
        if (tries++ < 60) frame = requestAnimationFrame(show);
        return;
      }
      // A value that was not added has no line of its own to ring
      const { changes, take } = context.current;
      if (!take.has(active) && !changes[active]?.a) return;
      line.classList.remove("diff-flash");
      void line.offsetWidth;
      line.classList.add("diff-flash");
    };
    show();
    return () => cancelAnimationFrame(frame);
  }, [active, merged, large]);

  const text = (line: MergedLine) => {
    if (line.gone) {
      return (
        <span className="min-w-0 whitespace-pre-wrap">
          {"  ".repeat(line.depth)}
          <span className="font-sans type-caption text-ink-secondary">
            {line.gone === 1
              ? t.linesRemoved1
              : fill(t.linesRemovedN, { n: formatNumber(lang, line.gone) })}
          </span>
        </span>
      );
    }
    return (
      <span
        className={cn(
          "min-w-0 grow",
          large ? "basis-0 truncate whitespace-pre" : "break-all whitespace-pre-wrap",
        )}
      >
        {"  ".repeat(line.depth)}
        {line.toks.map((tok, i) => {
          // On a tinted line the quiet colours step up, to keep their contrast
          const colour =
            tok.c === "p" || tok.c === "z"
              ? line.mark
                ? "text-ink-secondary"
                : "text-ink-muted"
              : valueColour(tok.c);
          return (
            // oxlint-disable-next-line react/no-array-index-key -- the tokens of a line never move
            <span key={i} className={colour}>
              {tok.x}
            </span>
          );
        })}
      </span>
    );
  };

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      <div className="flex min-h-10 shrink-0 items-center gap-1 border-b pr-2 pl-3 whitespace-nowrap max-md:min-h-12">
        <h2 className="min-w-0 truncate type-small font-medium">{t.mergedDocument}</h2>
        <span className="mr-auto ml-2 type-caption text-ink-muted">
          {merged && formatBytes(lang, merged.size)}
        </span>
        <CopyButton
          variant="ghost"
          size="icon-sm"
          title={t.copyMerged}
          disabled={!merged || stale}
          onCopy={onCopy}
        >
          <span className="sr-only">{t.copyMerged}</span>
        </CopyButton>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t.downloadMerged}
          title={t.downloadMerged}
          disabled={!merged || stale}
          onClick={onDownload}
        >
          <DownloadIcon />
        </Button>
        {onExpand && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={expanded ? t.collapseDocument : t.expandDocument}
            title={expanded ? t.collapseDocument : t.expandDocument}
            aria-pressed={expanded}
            onClick={onExpand}
          >
            {expanded ? <Minimize2Icon /> : <Maximize2Icon />}
          </Button>
        )}
      </div>
      <section
        ref={scroller}
        aria-label={t.mergedDocument}
        className={cn(
          "relative min-h-0 flex-1 scroll-thin overflow-y-auto type-code transition-opacity",
          large ? "leading-[21px]" : "leading-[1.6]",
          stale && "opacity-50",
        )}
      >
        <div
          className="py-1"
          style={large ? { paddingTop: view.before, paddingBottom: view.after } : undefined}
        >
          {drawn.map((line, n) => {
            const i = from + n;
            return (
              <div
                key={line.key}
                data-line={i}
                className={cn(
                  "relative flex items-start transition-colors duration-(--duration-base) ease-out",
                  line.mark && TINT[line.mark],
                  // A line that joins the document fades in; one already there only changes tint.
                  // `appear` would take over its transition, so it is for new lines alone
                  (line.mark === "add" || line.gone) && !large && "appear",
                  large && "h-[21px] overflow-hidden",
                )}
              >
                <span
                  className={cn(
                    "w-10 shrink-0 text-right tabular-nums select-none",
                    line.mark ? "text-ink-secondary" : "text-ink-muted",
                  )}
                >
                  {numbers[i]}
                </span>
                <span className="w-6 shrink-0 text-center font-medium select-none">
                  {line.mark && (
                    <span className={SIGN[line.mark][1]}>
                      <span aria-hidden>{SIGN[line.mark][0]}</span>
                      <span className="sr-only">{t[NAMES[line.mark]]} </span>
                    </span>
                  )}
                </span>
                <div className={cn("flex min-w-0 flex-1", !large && "flex-wrap")}>
                  {text(line)}
                  {line.first && (
                    <span className="ml-auto shrink-0 pr-3 pl-2 type-caption leading-[inherit] text-ink-secondary select-none">
                      {t.fromTarget}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
