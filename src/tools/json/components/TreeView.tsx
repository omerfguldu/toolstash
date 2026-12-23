import { ChevronRightIcon, EllipsisIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { useRowWindow } from "@/components/useRowWindow";
import { valueColour } from "@/components/valueColour";
import { useIsMobile } from "@/hooks/use-mobile";
import { fill, formatNumber, type Lang } from "@/lib/i18n";

import { pathsOf, type Edit, type Edited, type Path } from "../engine/edit";
import type { TreeRow } from "../engine/views";
import type { JsonStrings } from "../strings";
import { InlineInput } from "./InlineInput";
import { RowMenu } from "./RowMenu";

// The row heights of the classes below, for the windowing
const ROW = 28;
const PHONE_ROW = 40;

// Keys and values are tapped to edit them
const TOUCH = "max-md:h-10 max-md:min-w-10 max-md:text-left";

interface Props {
  rows: TreeRow[];
  t: JsonStrings;
  lang: Lang;
  /** Left out while the tree cannot be edited */
  onEdit?: (edit: Edit) => Edited | null;
  onCopy: (what: "value" | "path", path: Path) => void;
}

interface Editing {
  id: string;
  field: "key" | "value";
}

export function TreeView({ rows, t, lang, onEdit, onCopy }: Props) {
  // Rows are told apart by their path, so folding survives an edit
  const paths = useMemo(() => pathsOf(rows), [rows]);
  const ids = useMemo(() => paths.map((path) => JSON.stringify(path)), [paths]);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [editing, setEditing] = useState<Editing | null>(null);
  const [menu, setMenu] = useState<{ index: number; anchor: HTMLElement } | null>(null);
  const [shownRows, setShownRows] = useState(rows);
  if (shownRows !== rows) {
    setShownRows(rows);
    // The anchor of an open menu belongs to the old rows
    setMenu(null);
  }

  const visible = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < rows.length;) {
      out.push(i);
      i = collapsed.has(ids[i]!) ? rows[i]!.end : i + 1;
    }
    return out;
  }, [rows, ids, collapsed]);

  const scroller = useRef<HTMLDivElement>(null);
  const { start, end, before, after } = useRowWindow(
    scroller,
    visible.length,
    useIsMobile() ? PHONE_ROW : ROW,
  );

  // A new member opens for typing as soon as its row exists
  const pending = useRef<Editing | null>(null);
  useEffect(() => {
    const next = pending.current;
    if (!next || !ids.includes(next.id)) return;
    pending.current = null;
    setEditing(next);
  }, [ids]);

  const toggle = (id: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  function close(byKey: boolean) {
    setEditing(null);
    if (byKey) scroller.current?.focus({ preventScroll: true });
  }

  function commit(index: number, field: Editing["field"], value: string, byKey: boolean) {
    close(byKey);
    const path = paths[index]!;
    if (field === "value") onEdit?.({ type: "set", path, source: value });
    else if (value) onEdit?.({ type: "rename", path, name: value });
  }

  function add(index: number) {
    const inObject = rows[index]!.kind === "object";
    const result = onEdit?.({ type: "add", path: paths[index]!, name: "key", source: "null" });
    if (!result?.added) return;
    setCollapsed((current) => {
      const next = new Set(current);
      next.delete(ids[index]!);
      return next;
    });
    pending.current = { id: JSON.stringify(result.added), field: inObject ? "key" : "value" };
  }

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
        const id = ids[index]!;
        const container = row.kind === "object" || row.kind === "array";
        const open = !collapsed.has(id);
        const field = editing?.id === id ? editing.field : null;
        const name = (
          <span className={typeof row.name === "number" ? "text-ink-muted" : "text-syntax-key"}>
            {row.name}
          </span>
        );
        return (
          <div
            key={id}
            className="group flex h-7 w-max min-w-full items-center gap-2 pr-4 whitespace-pre hover:bg-active-line max-md:h-10 max-md:gap-3"
            style={{ paddingLeft: 12 + row.depth * 20 }}
          >
            {container && row.size > 0 ? (
              <button
                type="button"
                onClick={() => toggle(id)}
                aria-expanded={open}
                aria-label={open ? t.collapse : t.expand}
                className="relative flex size-4 shrink-0 items-center justify-center rounded-sm text-ink-muted max-md:after:absolute max-md:after:-inset-3"
              >
                <ChevronRightIcon
                  className={`size-3.5 transition-[rotate] duration-(--duration-fast) ease-out motion-reduce:transition-none ${open ? "rotate-90" : ""}`}
                  strokeWidth={1.5}
                />
              </button>
            ) : (
              <span className="size-4 shrink-0" />
            )}
            {field === "key" ? (
              <InlineInput
                label={t.keyField}
                initial={String(row.name)}
                onCommit={(value, byKey) => commit(index, "key", value, byKey)}
                onCancel={close}
              />
            ) : row.name === null ? null : typeof row.name === "string" && onEdit ? (
              // Tab goes through the row menus instead, so a long document has one stop per row
              <button
                type="button"
                tabIndex={-1}
                className={TOUCH}
                onClick={() => setEditing({ id, field: "key" })}
              >
                {name}
              </button>
            ) : (
              name
            )}
            {container ? (
              <span className="font-sans type-caption text-ink-muted">{count(row)}</span>
            ) : field === "value" ? (
              <InlineInput
                label={t.valueField}
                initial={row.value}
                onCommit={(value, byKey) => commit(index, "value", value, byKey)}
                onCancel={close}
              />
            ) : onEdit ? (
              <button
                type="button"
                tabIndex={-1}
                className={TOUCH}
                onClick={() => setEditing({ id, field: "value" })}
              >
                <span className={valueColour(row.kind)}>{row.value}</span>
              </button>
            ) : (
              <span className={valueColour(row.kind)}>{row.value}</span>
            )}
            {onEdit && (
              <button
                type="button"
                aria-label={t.rowActions}
                aria-haspopup="menu"
                onClick={(event) => setMenu({ index, anchor: event.currentTarget })}
                className="flex size-6 shrink-0 items-center justify-center rounded-sm text-ink-muted opacity-0 group-hover:opacity-100 hover:bg-muted hover:text-ink focus-visible:opacity-100 max-md:size-10 [@media(hover:none)]:opacity-100"
              >
                <EllipsisIcon className="size-3.5" />
              </button>
            )}
          </div>
        );
      })}
      <div style={{ height: after }} />

      {menu && onEdit && (
        <RowMenu
          anchor={menu.anchor}
          row={rows[menu.index]!}
          rows={rows}
          t={t}
          onClose={() => setMenu(null)}
          onStartEdit={(next) => setEditing({ id: ids[menu.index]!, field: next })}
          onAdd={() => add(menu.index)}
          onEdit={(type) => onEdit({ type, path: paths[menu.index]! })}
          onKeyEdit={(type) => onEdit({ type, key: String(rows[menu.index]!.name) })}
          onCopy={(what) => onCopy(what, paths[menu.index]!)}
        />
      )}
    </div>
  );
}
