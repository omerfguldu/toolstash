/** The differences of a merge, each with the two sides to choose from. */
import { cn } from "cn";
import { CheckIcon, EllipsisIcon } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { useRowWindow } from "@/components/useRowWindow";
import { valueColour } from "@/components/valueColour";
import { fill, formatNumber, type Lang } from "@/lib/i18n";

import type { Change, Preview } from "../engine/rows";
import type { ValueType } from "../engine/values";
import type { DiffStrings } from "../strings";
import { SIGN } from "../summary";
import type { Jump } from "./Result";

/** Beyond this many rows only those in view are drawn, each of one height */
const LARGE = 500;
const ROW = 52;
/** A stacked row with cells of 32px, and of 40px on a phone */
const STACKED = 128;
const PHONE = 144;

const NAMES = { add: "added", rem: "removed", chg: "changed", mov: "moved" } as const;
const KINDS: Record<ValueType, string> = {
  string: "s",
  number: "n",
  boolean: "b",
  null: "z",
  object: "p",
  array: "p",
};
const COLUMNS = "grid-cols-[184px_minmax(0,1fr)_minmax(0,1fr)_28px]";

interface ChoiceProps {
  on: boolean;
  /** Named inside the cell where no column header does it */
  side: string;
  named: boolean;
  preview: Preview | null;
  change: Change;
  disabled: boolean;
  onChoose: () => void;
  t: DiffStrings;
}

function Choice({ on, side, named, preview, change, disabled, onChoose, t }: ChoiceProps) {
  const colour =
    change.kind === "mov" || !preview || KINDS[preview.type] === "p"
      ? "text-ink-secondary"
      : valueColour(KINDS[preview.type]);
  return (
    <button
      type="button"
      // A cell holds more than an input can, and the row handles the keys of the radio group
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="radio"
      aria-checked={on}
      tabIndex={-1}
      disabled={disabled}
      onClick={onChoose}
      className={cn(
        "flex h-8 min-w-0 items-center gap-2 rounded-md border px-2 text-left type-code transition-[background-color,border-color,scale] duration-(--duration-base) ease-out active:scale-[0.97] motion-reduce:active:scale-100 max-md:h-10",
        on
          ? "border-primary bg-accent-soft"
          : "bg-surface enabled:hover:border-hairline-strong enabled:hover:bg-surface-sunken",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-4 shrink-0 items-center justify-center rounded-sm border text-primary-foreground transition-colors duration-(--duration-base) ease-out",
          on ? "border-primary bg-primary" : "border-ink-muted bg-surface",
        )}
      >
        <CheckIcon
          className={cn(
            "size-3 transition-opacity duration-(--duration-base) ease-out",
            !on && "opacity-0",
          )}
        />
      </span>
      <span
        className={cn(
          "shrink-0 font-sans type-caption",
          named ? "w-13" : "sr-only",
          on ? "text-ink-secondary" : "text-ink-muted",
        )}
      >
        {side}
      </span>
      <span
        className={cn(
          "min-w-0 flex-1 truncate transition-colors duration-(--duration-base) ease-out",
          on ? colour : "text-ink-muted",
          !preview && "font-sans",
        )}
      >
        {preview ? preview.text : t.absent}
      </span>
      {preview && change.typeChanged && (
        <span
          className={cn(
            "shrink-0 font-sans type-caption",
            on ? "text-ink-secondary" : "text-ink-muted",
          )}
        >
          {t[preview.type]}
        </span>
      )}
    </button>
  );
}

interface Props {
  changes: Change[];
  take: ReadonlySet<number>;
  onChoose: (index: number, target: boolean) => void;
  onTakeAll: () => void;
  onReset: () => void;
  /** The difference the keyboard is on */
  active: number | null;
  onActive: (index: number) => void;
  jump: Jump | null;
  onMenu: (index: number, anchor: HTMLElement) => void;
  /** Path and kind above the cells, the cells one above the other */
  stacked: boolean;
  mobile: boolean;
  /** The result on screen is older than the inputs */
  stale: boolean;
  t: DiffStrings;
  lang: Lang;
}

export function MergeList({
  changes,
  take,
  onChoose,
  onTakeAll,
  onReset,
  active,
  onActive,
  jump,
  onMenu,
  stacked,
  mobile,
  stale,
  t,
  lang,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const large = changes.length > LARGE;
  const height = !stacked ? ROW : mobile ? PHONE : STACKED;
  const view = useRowWindow(scroller, large ? changes.length : 0, height);
  const from = large ? view.start : 0;
  const drawn = large ? changes.slice(view.start, view.end) : changes;
  const tabbed = active !== null && active < changes.length ? active : 0;

  const jumped = useRef<number>(undefined);
  useEffect(() => {
    if (!jump || jumped.current === jump.stamp) return;
    jumped.current = jump.stamp;
    const box = scroller.current;
    // A list that is out of view is not scrolled or focused
    if (!box || !box.checkVisibility({ visibilityProperty: true })) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (large) box.scrollTo({ top: jump.index * height - box.clientHeight / 2 });
    let tries = 0;
    const show = () => {
      const row = box.querySelector<HTMLElement>(`[data-change="${jump.index}"]`);
      if (!row) {
        if (tries++ < 60) requestAnimationFrame(show);
        return;
      }
      if (!large) row.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
      row.focus({ preventScroll: true });
      row.classList.remove("diff-flash");
      void row.offsetWidth;
      row.classList.add("diff-flash");
    };
    show();
  }, [jump, large, height]);

  function onKeyDown(event: KeyboardEvent<HTMLElement>, index: number) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const row = event.currentTarget;
    const own = event.target === row;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = event.key === "ArrowDown" ? row.nextElementSibling : row.previousElementSibling;
      (next as HTMLElement | null)?.focus();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      if (!stale) onChoose(index, event.key === "ArrowRight");
    } else if (event.key === " " && own) {
      event.preventDefault();
      if (!stale) onChoose(index, !take.has(index));
    } else if (event.key === "Enter" && own) {
      event.preventDefault();
      onMenu(index, row.querySelector<HTMLElement>("[data-more]") ?? row);
    }
  }

  return (
    <div className={cn("flex h-full min-h-0 flex-col transition-opacity", stale && "opacity-50")}>
      <div className="flex min-h-10 shrink-0 flex-wrap items-center gap-x-1 border-b py-1 pr-2 pl-3 max-md:min-h-12">
        <p className="type-small font-medium whitespace-nowrap tabular-nums" aria-live="polite">
          {fill(t.fromTargetN, {
            n: formatNumber(lang, take.size),
            m: formatNumber(lang, changes.length),
          })}
        </p>
        {/* Both wrap together and stay at the right */}
        <div className="ml-auto flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            disabled={stale || take.size === changes.length}
            onClick={onTakeAll}
          >
            {t.takeAll}
          </Button>
          <Button variant="ghost" size="sm" disabled={stale || !take.size} onClick={onReset}>
            {t.reset}
          </Button>
        </div>
      </div>

      {!stacked && (
        <div
          aria-hidden
          className={cn(
            "grid h-8 shrink-0 items-center gap-2 border-b px-3 type-small text-ink-muted",
            COLUMNS,
          )}
        >
          <span>{t.colPath}</span>
          <span>{t.source}</span>
          <span>{t.target}</span>
        </div>
      )}

      <div ref={scroller} className="min-h-0 flex-1 scroll-thin overflow-y-auto">
        <ul
          aria-label={t.choices}
          style={large ? { paddingTop: view.before, paddingBottom: view.after } : undefined}
        >
          {drawn.map((change, n) => {
            const index = from + n;
            const [sign, colour] = SIGN[change.kind];
            const taken = take.has(index);
            const cell = (target: boolean) => (
              <Choice
                on={taken === target}
                side={target ? t.target : t.source}
                named={stacked}
                preview={target ? change.b : change.a}
                change={change}
                disabled={stale}
                onChoose={() => onChoose(index, target)}
                t={t}
              />
            );
            return (
              // Arrow keys move between rows and choose a side, Enter opens the row's menu
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
              <li
                key={index}
                data-change={index}
                // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                tabIndex={index === tabbed ? 0 : -1}
                onFocus={() => onActive(index)}
                onKeyDown={(event) => onKeyDown(event, index)}
                style={large ? { height } : undefined}
                className={cn(
                  "group/row relative grid min-h-13 content-center items-center border-b px-3 py-1.5 outline-offset-[-2px]",
                  stacked ? "grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1.5 py-2" : "gap-2",
                  !stacked && COLUMNS,
                  large && "overflow-hidden",
                )}
              >
                <div className="grid min-w-0 grid-cols-[16px_minmax(0,1fr)] items-baseline gap-x-1.5">
                  <b className={cn("text-center type-code font-semibold", colour)} aria-hidden>
                    {sign}
                  </b>
                  <span className={cn("type-code", large ? "truncate" : "wrap-anywhere")}>
                    {change.where}
                  </span>
                  <span className="col-start-2 type-caption text-ink-muted">
                    {change.typeChanged ? t.typeChangedKind : t[NAMES[change.kind]]}
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label={fill(t.sideFor, { path: change.where })}
                  className={
                    stacked ? "col-span-2 row-start-2 flex min-w-0 flex-col gap-1.5" : "contents"
                  }
                >
                  {cell(false)}
                  {cell(true)}
                </div>
                <button
                  type="button"
                  data-more
                  aria-label={t.rowActions}
                  aria-haspopup="menu"
                  tabIndex={-1}
                  onClick={(event) => onMenu(index, event.currentTarget)}
                  className={cn(
                    "flex size-7 items-center justify-center justify-self-end rounded-sm text-ink-secondary opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 hover:bg-surface-sunken pointer-coarse:opacity-100",
                    stacked && "col-start-2 row-start-1",
                    stacked && mobile && "size-10",
                  )}
                >
                  <EllipsisIcon className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
