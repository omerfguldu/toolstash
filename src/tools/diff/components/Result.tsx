/** The aligned view: two columns that scroll as one, or a single column on a phone. */
import { cn } from "cn";
import { ChevronDownIcon, EllipsisIcon } from "lucide-react";
import { useEffect, useMemo, useRef, type KeyboardEvent } from "react";

import { useRowWindow } from "@/components/useRowWindow";
import { valueColour } from "@/components/valueColour";
import { fill, formatNumber, type Lang } from "@/lib/i18n";

import { foldRows, isDifferent } from "../engine/fold";
import type { Diff } from "../engine/process";
import type { Cell, Mark, Row } from "../engine/rows";
import type { DiffStrings } from "../strings";
import { SIGN, TINT } from "../summary";

/** Beyond this many lines only those in view are drawn, and none of them wraps */
const LARGE = 1500;
const LINE = 21;

export interface Jump {
  row: number;
  /** The difference that starts on that row */
  index: number;
  /** Changes on every request, so the same row can be asked for twice */
  stamp: number;
}

interface Props {
  diff: Diff;
  onlyDifferences: boolean;
  opened: Set<number>;
  onUnfold: (from: number) => void;
  /** A difference to bring into view */
  jump: Jump | null;
  onMenu: (entry: number, anchor: HTMLElement) => void;
  /** One column with removed lines above added ones */
  unified: boolean;
  dimmed: boolean;
  t: DiffStrings;
  lang: Lang;
}

type Line =
  | { type: "fold"; from: number; count: number; ignored: number }
  | { type: "row"; index: number; side: "both" | "left" | "right" };

const NAMES = { add: "added", rem: "removed", chg: "changed", mov: "moved" } as const;

interface TextProps {
  cell: Cell;
  large: boolean;
}

function Text({ cell, large }: TextProps) {
  return (
    <span
      className={cn(
        "max-w-full min-w-0 grow",
        large ? "basis-0 truncate whitespace-pre" : "break-all whitespace-pre-wrap",
      )}
    >
      {"  ".repeat(cell.depth)}
      {cell.toks.map((tok, i) => {
        // On a tinted line the quiet colours step up, to keep their contrast
        const quiet = tok.c === "p" || tok.c === "z";
        const colour = quiet
          ? cell.mark
            ? "text-ink-secondary"
            : "text-ink-muted"
          : valueColour(tok.c);
        const range = cell.highlight?.token === i ? cell.highlight : null;
        return (
          // oxlint-disable-next-line react/no-array-index-key -- the tokens of a line never move
          <span key={i} className={cell.ignored ? "text-ink-muted" : colour}>
            {range ? (
              <>
                {tok.x.slice(0, range.from)}
                <mark className="rounded-[2px] bg-warning/22 text-ink">
                  {tok.x.slice(range.from, range.to)}
                </mark>
                {tok.x.slice(range.to)}
              </>
            ) : (
              tok.x
            )}
          </span>
        );
      })}
    </span>
  );
}

function Sign({ mark, t }: { mark: Mark | null; t: DiffStrings }) {
  if (!mark) return <span className="w-6 shrink-0" />;
  const [sign, colour] = SIGN[mark];
  return (
    <span className={cn("w-6 shrink-0 text-center font-medium", colour)}>
      <span aria-hidden>{sign}</span>
      <span className="sr-only">{t[NAMES[mark]]} </span>
    </span>
  );
}

const LineNumber = ({ value, mark }: { value: number | undefined; mark: Mark | null }) => (
  <span
    className={cn(
      "w-10 shrink-0 text-right tabular-nums select-none",
      mark ? "text-ink-secondary" : "text-ink-muted",
    )}
  >
    {value}
  </span>
);

export function Result({
  diff,
  onlyDifferences,
  opened,
  onUnfold,
  jump,
  onMenu,
  unified,
  dimmed,
  t,
  lang,
}: Props) {
  const scroller = useRef<HTMLElement>(null);
  const { rows } = diff;

  const lines = useMemo(() => {
    const out: Line[] = [];
    for (const item of foldRows(rows, onlyDifferences, opened)) {
      if (item.type === "fold") out.push(item);
      else {
        const { left, right } = rows[item.index]!;
        // In one column a changed pair takes two lines, the old text first
        if (unified && left && right && (left.mark === "chg" || right.mark === "chg")) {
          out.push({ type: "row", index: item.index, side: "left" });
          out.push({ type: "row", index: item.index, side: "right" });
        } else out.push({ type: "row", index: item.index, side: "both" });
      }
    }
    return out;
  }, [rows, onlyDifferences, opened, unified]);

  const large = lines.length > LARGE;
  const view = useRowWindow(scroller, large ? lines.length : 0, LINE);
  const shown = large ? lines.slice(view.start, view.end) : lines;
  const anchors = useMemo(() => new Set(diff.differences), [diff]);
  const firstDifference = diff.differences[0];

  const rowElement = (index: number) =>
    scroller.current?.querySelector<HTMLElement>(`[data-row="${index}"]`);

  const jumped = useRef<number>(undefined);
  useEffect(() => {
    if (!jump || jumped.current === jump.stamp) return;
    jumped.current = jump.stamp;
    const box = scroller.current;
    if (!box) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const at = lines.findIndex((line) => line.type === "row" && line.index === jump.row);
    if (at < 0) return;
    // In a long document only a short way is worth gliding
    const near = !large || Math.abs(at * LINE - box.scrollTop) < box.clientHeight * 2;
    const behavior = calm || !near ? "auto" : "smooth";
    if (large) box.scrollTo({ top: at * LINE - box.clientHeight / 2, behavior });
    // Far rows are only drawn once the scroll gets near them
    let tries = 0;
    const show = () => {
      const row = rowElement(jump.row);
      if (!row) {
        if (tries++ < 60) requestAnimationFrame(show);
        return;
      }
      if (!large) row.scrollIntoView({ block: "center", behavior });
      row.focus({ preventScroll: true });
      // Restarts the ring when the same row is asked for again
      row.classList.remove("diff-flash");
      void row.offsetWidth;
      row.classList.add("diff-flash");
    };
    show();
  }, [jump, lines, large]);

  function onKeyDown(event: KeyboardEvent<HTMLElement>, row: Row) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter") {
      event.preventDefault();
      const more = event.currentTarget.querySelector<HTMLElement>("button");
      onMenu(row.entry, more ?? event.currentTarget);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    let next: Element | null = event.currentTarget;
    do {
      next = event.key === "ArrowDown" ? next.nextElementSibling : next.previousElementSibling;
    } while (next && !next.hasAttribute("data-row"));
    (next as HTMLElement | null)?.focus();
  }

  const note = (cell: Cell) => {
    if (!cell.note) return "";
    if (cell.note.kind === "index") return fill(t.indexSource, { i: cell.note.index });
    if (cell.note.kind === "ignored") return t.ignoredNote;
    const type = t[cell.note.type];
    return cell.note.changed ? fill(t.typeChanged, { type }) : type;
  };

  const column = (cell: Cell | null) =>
    !cell ? (
      <div className="min-w-0 bg-canvas" />
    ) : (
      <div className={cn("flex min-w-0 items-start", cell.mark && TINT[cell.mark])}>
        <LineNumber value={cell.no} mark={cell.mark} />
        <Sign mark={cell.mark} t={t} />
        {/* In a narrow column the note drops under its line rather than squeezing the code */}
        <div className={cn("flex min-w-0 flex-1", !large && "flex-wrap")}>
          <Text cell={cell} large={large} />
          {cell.note && (
            <span className="mr-8 ml-auto shrink-0 pl-2 type-caption leading-[inherit] text-ink-secondary">
              {note(cell)}
            </span>
          )}
        </div>
      </div>
    );

  const single = (row: Row, side: "both" | "left" | "right") => {
    const cell = side === "left" ? row.left! : (row.right ?? row.left)!;
    const both = side === "both" && row.left && row.right;
    const moved =
      both && row.left!.note?.kind === "index" && row.right!.note?.kind === "index"
        ? fill(t.indexBoth, { a: row.left!.note.index, b: row.right!.note.index })
        : "";
    return (
      <div className={cn("flex min-w-0 items-start", cell.mark && TINT[cell.mark])}>
        <LineNumber value={side === "right" ? undefined : row.left?.no} mark={cell.mark} />
        <LineNumber value={side === "left" ? undefined : row.right?.no} mark={cell.mark} />
        <Sign mark={cell.mark} t={t} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Text cell={cell} large={large} />
          {!large && (moved || cell.note) && (
            <span className="self-end type-caption text-ink-secondary">{moved || note(cell)}</span>
          )}
        </div>
      </div>
    );
  };

  return (
    <section
      ref={scroller}
      aria-label={t.result}
      className={cn(
        "appear min-h-0 flex-1 scroll-thin overflow-y-auto type-code transition-opacity",
        large ? "leading-[21px]" : "leading-[1.6]",
        dimmed && "opacity-50",
      )}
    >
      <div
        className="min-h-full py-1"
        style={large ? { paddingTop: view.before, paddingBottom: view.after } : undefined}
      >
        {shown.map((line) => {
          if (line.type === "fold") {
            return (
              <button
                key={`fold-${line.from}`}
                type="button"
                onClick={() => onUnfold(line.from)}
                className={cn(
                  "flex w-full items-center justify-center gap-2 border-y bg-canvas font-sans type-caption text-ink-muted transition-colors duration-[120ms] hover:text-ink",
                  large ? "h-[21px]" : "h-7 max-md:h-10",
                )}
              >
                <ChevronDownIcon className="size-3.5" />
                {line.ignored
                  ? fill(t.hiddenIgnored, {
                      n: formatNumber(lang, line.count),
                      m: formatNumber(lang, line.ignored),
                    })
                  : fill(t.unchanged, { n: formatNumber(lang, line.count) })}
              </button>
            );
          }
          const row = rows[line.index]!;
          const different = isDifferent(row);
          const anchor = anchors.has(line.index);
          return (
            // Arrow keys move between rows and Enter opens the row's menu
            // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
            <div
              key={`${line.index}-${line.side}`}
              data-row={line.index}
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
              tabIndex={line.index === firstDifference && line.side !== "right" ? 0 : -1}
              onKeyDown={(event) => onKeyDown(event, row)}
              className={cn(
                "group/row relative grid outline-offset-[-2px]",
                !unified && "grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)]",
                // Only the line that carries the button has to make room for a finger
                anchor &&
                  !large &&
                  line.side !== "left" &&
                  "pointer-coarse:min-h-10 pointer-coarse:[&>div:last-of-type]:pr-9",
                large && "h-[21px] overflow-hidden",
                // Rows that were folded away fade in
                !large && !different && opened.size > 0 && "appear",
              )}
            >
              {unified ? (
                single(row, line.side)
              ) : (
                <>
                  {column(row.left)}
                  <div className="border-x" />
                  {column(row.right)}
                </>
              )}
              {line.side !== "left" && (
                <button
                  type="button"
                  aria-label={t.rowActions}
                  aria-haspopup="menu"
                  tabIndex={-1}
                  onClick={(event) => onMenu(row.entry, event.currentTarget)}
                  className={cn(
                    "absolute top-0 right-1 flex h-5 w-7 items-center justify-center rounded-sm border bg-surface text-ink-secondary opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 pointer-coarse:top-2.5 pointer-coarse:right-1.5 pointer-coarse:after:absolute pointer-coarse:after:-inset-x-[7px] pointer-coarse:after:-inset-y-[11px]",
                    // There is no hover on touch, so differences always offer it
                    anchor && "pointer-coarse:opacity-100",
                    !anchor && "pointer-coarse:hidden",
                  )}
                >
                  <EllipsisIcon className="size-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
