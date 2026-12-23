/** The list view: one row for each difference, filtered by kind. */
import { cn } from "cn";
import { EllipsisIcon } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent } from "react";

import { Segmented } from "@/components/Toolbar";
import { useRowWindow } from "@/components/useRowWindow";
import { fill, formatNumber, type Lang } from "@/lib/i18n";

import type { Change, Mark, Preview } from "../engine/rows";
import type { DiffStrings } from "../strings";
import { SIGN, TINT } from "../summary";
import type { Jump } from "./Result";

export type Kind = "all" | Mark;

/** Beyond this many rows only those in view are drawn, each of one height */
const LARGE = 500;
const ROW = 36;
const PHONE_ROW = 80;
const COLUMNS = "grid-cols-[minmax(0,1.2fr)_150px_minmax(0,1fr)_minmax(0,1fr)_36px]";

const NAMES = { add: "added", rem: "removed", chg: "changed", mov: "moved" } as const;

interface Props {
  changes: Change[];
  /** The differences the filter lets through */
  shown: number[];
  filter: Kind;
  onFilter: (kind: Kind) => void;
  ignoredNames: string[];
  /** A difference to bring into view */
  jump: Jump | null;
  onShow: (index: number) => void;
  onMenu: (index: number, anchor: HTMLElement) => void;
  stacked: boolean;
  dimmed: boolean;
  t: DiffStrings;
  lang: Lang;
}

export function Changes({
  changes,
  shown,
  filter,
  onFilter,
  ignoredNames,
  jump,
  onShow,
  onMenu,
  stacked,
  dimmed,
  t,
  lang,
}: Props) {
  const scroller = useRef<HTMLElement>(null);
  const large = shown.length > LARGE;
  const height = stacked ? PHONE_ROW : ROW;
  const view = useRowWindow(scroller, large ? shown.length : 0, height);
  const drawn = large ? shown.slice(view.start, view.end) : shown;

  const options = (["all", "add", "rem", "chg", "mov"] as const).flatMap((kind) => {
    const n = kind === "all" ? changes.length : changes.filter((c) => c.kind === kind).length;
    if (!n) return [];
    const label = kind === "all" ? t.all : t[NAMES[kind]];
    return { value: kind as Kind, label: `${label} ${formatNumber(lang, n)}` };
  });

  const jumped = useRef<number>(undefined);
  useEffect(() => {
    if (!jump || jumped.current === jump.stamp) return;
    jumped.current = jump.stamp;
    const box = scroller.current;
    const at = shown.indexOf(jump.index);
    if (!box || at < 0) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (large) box.scrollTo({ top: at * height - box.clientHeight / 2 });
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
  }, [jump, shown, large, height]);

  function onKeyDown(event: KeyboardEvent<HTMLElement>, index: number) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter") {
      event.preventDefault();
      onShow(index);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const next =
      event.key === "ArrowDown"
        ? event.currentTarget.nextElementSibling
        : event.currentTarget.previousElementSibling;
    (next as HTMLElement | null)?.focus();
  }

  const value = (preview: Preview | null, change: Change, label: string) => (
    <span className={cn("min-w-0 type-code", large ? "truncate" : "line-clamp-3 break-all")}>
      <span className={stacked ? "font-sans type-caption text-ink-muted" : "sr-only"}>
        {label}
        {": "}
      </span>
      {preview ? preview.text : <span className="text-ink-muted">–</span>}
      {preview && change.typeChanged && (
        <span className="ml-1.5 font-sans type-caption text-ink-muted">{t[preview.type]}</span>
      )}
    </span>
  );

  return (
    <div
      className={cn(
        "appear flex min-h-0 flex-1 flex-col transition-opacity",
        dimmed && "opacity-50",
      )}
    >
      <div className="flex h-11 shrink-0 [scrollbar-width:none] items-center overflow-x-auto overflow-y-hidden border-b px-2">
        <Segmented label={t.filterByKind} value={filter} options={options} onChange={onFilter} />
      </div>
      {!stacked && (
        <div
          aria-hidden
          className={cn(
            "grid h-8 shrink-0 items-center gap-3 border-b pr-1 pl-3 type-small text-ink-muted",
            COLUMNS,
          )}
        >
          <span>{t.colPath}</span>
          <span>{t.colKind}</span>
          <span>{t.colSource}</span>
          <span>{t.colTarget}</span>
        </div>
      )}
      <section
        ref={scroller}
        aria-label={t.listView}
        className="min-h-0 flex-1 scroll-thin overflow-y-auto"
      >
        <ul style={large ? { paddingTop: view.before, paddingBottom: view.after } : undefined}>
          {drawn.map((index) => {
            const change = changes[index]!;
            const [sign, colour] = SIGN[change.kind];
            const kind = change.typeChanged ? t.typeChangedKind : t[NAMES[change.kind]];
            return (
              // Arrow keys move between rows and Enter shows the difference in place
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
              <li
                key={index}
                data-change={index}
                // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                tabIndex={index === shown[0] ? 0 : -1}
                onKeyDown={(event) => onKeyDown(event, index)}
                style={large ? { height } : undefined}
                className={cn(
                  "group/row relative grid items-center border-b outline-offset-[-2px] hover:bg-active-line",
                  stacked
                    ? "grid-cols-[minmax(0,1fr)_auto_40px] gap-x-2 py-1.5 pr-1 pl-3"
                    : cn("min-h-9 gap-3 py-1 pr-1 pl-3", COLUMNS),
                  large && "overflow-hidden",
                )}
              >
                <button
                  type="button"
                  tabIndex={-1}
                  title={t.showAligned}
                  onClick={() => onShow(index)}
                  className={cn(
                    "min-w-0 text-left type-code underline-offset-4 hover:underline",
                    large ? "truncate" : "break-all",
                    stacked && "min-h-8",
                  )}
                >
                  {change.where}
                </button>
                <span
                  className={cn(
                    "inline-flex w-fit items-center gap-1 rounded-sm px-1.5 py-px type-caption whitespace-nowrap",
                    TINT[change.kind],
                  )}
                >
                  <b className={cn("font-semibold", colour)} aria-hidden>
                    {sign}
                  </b>
                  {kind}
                </span>
                <div
                  className={stacked ? "col-span-3 row-start-2 flex min-w-0 flex-col" : "contents"}
                >
                  {value(change.a, change, t.source)}
                  {value(change.b, change, t.target)}
                </div>
                <button
                  type="button"
                  aria-label={t.rowActions}
                  aria-haspopup="menu"
                  onClick={(event) => onMenu(index, event.currentTarget)}
                  className={cn(
                    "flex size-7 items-center justify-center justify-self-end rounded-sm text-ink-secondary opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 hover:bg-surface-sunken pointer-coarse:opacity-100",
                    stacked && "col-start-3 row-start-1 size-10",
                  )}
                >
                  <EllipsisIcon className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
        {ignoredNames.length > 0 && (
          <p className="px-3 py-2 type-small text-ink-muted">
            {fill(t.notListed, { names: ignoredNames.join(", ") })}
          </p>
        )}
      </section>
    </div>
  );
}
