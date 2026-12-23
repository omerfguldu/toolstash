// Rows and columns are positions in the data; there is no other identity to key by
/* oxlint-disable react/no-array-index-key */
import { useRef } from "react";

import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useRowWindow } from "@/components/useRowWindow";
import { valueColour } from "@/components/valueColour";

import type { Table } from "../engine/views";
import type { JsonStrings } from "../strings";

const ROW = 28;

export function TableView({ table, t }: { table: Table; t: JsonStrings }) {
  const scroller = useRef<HTMLDivElement>(null);
  const { start, end, before, after } = useRowWindow(scroller, table.rows.length, ROW);
  const columns =
    table.shape === "key-value"
      ? [t.colKey, t.colValue]
      : table.shape === "items"
        ? [t.colItem, t.colValue]
        : table.columns;

  return (
    // A scrolling region has to be reachable by keyboard
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div ref={scroller} className="h-full scroll-thin overflow-auto" tabIndex={0}>
      <table className="w-full caption-bottom border-separate border-spacing-0 type-code">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map((name, i) => (
              <TableHead
                key={i}
                scope="col"
                className="sticky top-0 h-8 border-b bg-surface px-3 font-sans type-small font-normal text-ink-muted"
              >
                {name}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {before > 0 && <tr style={{ height: before }} />}
          {table.rows.slice(start, end).map((cells, i) => (
            <TableRow key={start + i} className="h-7 hover:bg-active-line">
              {cells.map((cell, j) => (
                <TableCell
                  key={j}
                  title={cell.text}
                  className={`h-7 max-w-80 truncate border-b px-3 py-0 tabular-nums ${valueColour(cell.kind)}`}
                >
                  {cell.text}
                </TableCell>
              ))}
            </TableRow>
          ))}
          {after > 0 && <tr style={{ height: after }} />}
        </TableBody>
      </table>
    </div>
  );
}
