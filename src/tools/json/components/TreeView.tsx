import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { fill, formatNumber, type Lang } from "@/lib/i18n";

import type { TreeRow } from "../engine/views";
import type { JsonStrings } from "../strings";
import { useRowWindow } from "./useRowWindow";
import { valueColour } from "./valueColour";

const ROW = 28;

interface Props {
  rows: TreeRow[];
  t: JsonStrings;
  lang: Lang;
}

export function TreeView({ rows, t, lang }: Props) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<number>>(new Set());
  const [shownRows, setShownRows] = useState(rows);
  if (shownRows !== rows) {
    setShownRows(rows);
    setCollapsed(new Set());
  }

  const visible = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < rows.length;) {
      out.push(i);
      i = collapsed.has(i) ? rows[i]!.end : i + 1;
    }
    return out;
  }, [rows, collapsed]);

  const scroller = useRef<HTMLDivElement>(null);
  const { start, end, before, after } = useRowWindow(scroller, visible.length, ROW);

  const toggle = (index: number) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(index)) next.add(index);
      return next;
    });

  const count = (row: TreeRow) =>
    row.kind === "object"
      ? row.size === 1
        ? t.key1
        : fill(t.keys, { n: formatNumber(lang, row.size) })
      : row.size === 1
        ? t.item1
        : fill(t.items, { n: formatNumber(lang, row.size) });

  return (
    // A scrolling region has to be reachable by keyboard
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div ref={scroller} className="h-full scroll-thin overflow-auto py-2 type-code" tabIndex={0}>
      <div style={{ height: before }} />
      {visible.slice(start, end).map((index) => {
        const row = rows[index]!;
        const container = row.kind === "object" || row.kind === "array";
        const open = !collapsed.has(index);
        const Caret = open ? ChevronDownIcon : ChevronRightIcon;
        return (
          <div
            key={index}
            className="flex h-7 w-max min-w-full items-center gap-2 pr-4 whitespace-pre hover:bg-active-line"
            style={{ paddingLeft: 12 + row.depth * 20 }}
          >
            {container && row.size > 0 ? (
              <button
                type="button"
                onClick={() => toggle(index)}
                aria-expanded={open}
                aria-label={open ? t.collapse : t.expand}
                className="flex size-4 shrink-0 items-center justify-center rounded-sm text-ink-muted"
              >
                <Caret className="size-3.5" strokeWidth={1.5} />
              </button>
            ) : (
              <span className="size-4 shrink-0" />
            )}
            {row.name !== null && (
              <span className={typeof row.name === "number" ? "text-ink-muted" : "text-syntax-key"}>
                {row.name}
              </span>
            )}
            {container ? (
              <span className="font-sans type-caption text-ink-muted">{count(row)}</span>
            ) : (
              <span className={valueColour(row.kind)}>{row.value}</span>
            )}
          </div>
        );
      })}
      <div style={{ height: after }} />
    </div>
  );
}
