/** Which rows are shown: long runs without a difference fold into one line. */
import type { Row } from "./rows.ts";

export type Item =
  | { type: "row"; index: number }
  | { type: "fold"; from: number; count: number; ignored: number };

/** Unchanged lines kept around a difference */
const CONTEXT = 3;

export const isDifferent = (row: Row) => !!(row.left?.mark || row.right?.mark);

/** Whether the row starts an ignored difference */
const isIgnored = (row: Row) =>
  row.left?.note?.kind === "ignored" || row.right?.note?.kind === "ignored";

/** `opened` holds the first row of each run the user has unfolded */
export function foldRows(rows: Row[], onlyDifferences: boolean, opened: Set<number>): Item[] {
  const every = (from: number, to: number): Item[] =>
    Array.from({ length: to - from }, (_, n) => ({ type: "row", index: from + n }));
  if (!onlyDifferences) return every(0, rows.length);

  const keep = new Uint8Array(rows.length);
  rows.forEach((row, i) => {
    if (isDifferent(row)) keep.fill(1, Math.max(0, i - CONTEXT), i + CONTEXT + 1);
  });
  // Nothing differs: there is nothing to fold towards
  if (!keep.includes(1)) return every(0, rows.length);

  const items: Item[] = [];
  for (let i = 0; i < rows.length;) {
    let end = i + 1;
    while (end < rows.length && keep[end] === keep[i]) end++;
    // A fold that stands for one line would save nothing
    if (keep[i] || end - i < 2 || opened.has(i)) items.push(...every(i, end));
    else {
      const ignored = rows.slice(i, end).filter(isIgnored).length;
      items.push({ type: "fold", from: i, count: end - i, ignored });
    }
    i = end;
  }
  return items;
}
