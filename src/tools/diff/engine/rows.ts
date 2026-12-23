/** Turns matched values into the rows of the aligned view, and lists the differences in them. */
import type { Path } from "../../../lib/json/path.ts";
import type { Token } from "../../../lib/json/tokens.ts";
import type { Pair, Rules } from "./match.ts";
import type { Value, ValueType } from "./values.ts";

export type Mark = "add" | "rem" | "chg" | "mov";

export type Note =
  | { kind: "index"; index: number }
  | { kind: "type"; type: ValueType; changed: boolean };

export interface Cell {
  /** Line number in this column */
  no: number;
  depth: number;
  toks: Token[];
  mark: Mark | null;
  note?: Note;
  /** The changed characters of a string: which token, from and to */
  highlight?: { token: number; from: number; to: number };
}

export interface Row {
  left: Cell | null;
  right: Cell | null;
  /** Which value the row belongs to */
  entry: number;
  /** Which difference it is part of */
  diff: number | null;
}

/** One value as the row menu sees it */
export interface Entry {
  path: Path;
  /** Where the value is in each document */
  a: { from: number; to: number } | null;
  b: { from: number; to: number } | null;
}

export interface Counts {
  added: number;
  removed: number;
  changed: number;
  moved: number;
  /** How many of the changed ones are a different kind of value now */
  types: number;
}

export interface Layout {
  rows: Row[];
  entries: Entry[];
  /** The first row of each difference, in reading order */
  differences: number[];
  counts: Counts;
}

interface Line {
  depth: number;
  toks: Token[];
}

const punct = (x: string): Token => ({ c: "p", x });
const BRACKETS = { object: ["{", "}"], array: ["[", "]"] } as const;
const byName = new Intl.Collator("en");

const head = (value: Value): Token[] =>
  value.keySource === null ? [] : [{ c: "k", x: value.keySource }, punct(": ")];
const tail = (comma: boolean) => (comma ? [punct(",")] : []);
const scalar = (value: Value): Token => ({
  c: (value.type === "null" ? "z" : value.type[0]!) as Token["c"],
  x: value.source,
});

/** One side's value laid out on its own */
function linesOf(value: Value, depth: number, comma: boolean, sortKeys: boolean, out: Line[] = []) {
  if (!value.kids) {
    out.push({ depth, toks: [...head(value), scalar(value), ...tail(comma)] });
    return out;
  }
  const [open, close] = BRACKETS[value.type as "object" | "array"];
  if (!value.kids.length) {
    out.push({ depth, toks: [...head(value), punct(open + close), ...tail(comma)] });
    return out;
  }
  out.push({ depth, toks: [...head(value), punct(open)] });
  const kids =
    sortKeys && value.type === "object"
      ? [...value.kids].sort((a, b) => byName.compare(a.key!, b.key!))
      : value.kids;
  kids.forEach((kid, i) => linesOf(kid, depth + 1, i < kids.length - 1, sortKeys, out));
  out.push({ depth, toks: [punct(close), ...tail(comma)] });
  return out;
}

/** The part of two strings that differs, when the ends still have something in common */
export function changedRange(a: string, b: string) {
  const left = Array.from(a);
  const right = Array.from(b);
  const most = Math.min(left.length, right.length);
  let start = 0;
  while (start < most && left[start] === right[start]) start++;
  let end = 0;
  while (end < most - start && left[left.length - 1 - end] === right[right.length - 1 - end]) end++;
  // Only the quotes are shared: the row's tint already says it all
  if (start <= 1 && end <= 1) return null;
  const at = (chars: string[], n: number) => chars.slice(0, n).join("").length;
  return {
    a: { from: at(left, start), to: at(left, left.length - end) },
    b: { from: at(right, start), to: at(right, right.length - end) },
  };
}

export function layOut(root: Pair, rules: Rules): Layout {
  const rows: Row[] = [];
  const entries: Entry[] = [];
  const differences: number[] = [];
  const counts: Counts = { added: 0, removed: 0, changed: 0, moved: 0, types: 0 };
  let leftNo = 0;
  let rightNo = 0;

  const difference = () => differences.push(rows.length) - 1;

  const push = (
    left: (Line & Partial<Cell>) | null,
    right: (Line & Partial<Cell>) | null,
    entry: number,
    diff: number | null,
  ) => {
    rows.push({
      left: left && { mark: null, ...left, no: ++leftNo },
      right: right && { mark: null, ...right, no: ++rightNo },
      entry,
      diff,
    });
  };

  const emit = (
    pair: Pair,
    path: Path,
    depth: number,
    commaA: boolean,
    commaB: boolean,
    /** Inherited from a moved item the rows are inside of */
    mark: Mark | null,
    diff: number | null,
  ) => {
    const { a, b, kids } = pair;
    const entry =
      entries.push({
        path,
        a: a && { from: a.from, to: a.to },
        b: b && { from: b.from, to: b.to },
      }) - 1;

    if (!a || !b) {
      const own = a ? "rem" : "add";
      counts[a ? "removed" : "added"]++;
      const id = difference();
      for (const line of linesOf((a ?? b)!, depth, a ? commaA : commaB, rules.sortKeys)) {
        const cell = { ...line, mark: own as Mark };
        push(a ? cell : null, b ? cell : null, entry, id);
      }
      return;
    }

    if (pair.moved) {
      counts.moved++;
      diff = difference();
      mark = "mov";
    }
    const movedNote = (index: number): Note | undefined =>
      pair.moved ? { kind: "index", index } : undefined;

    if (pair.typeChanged || (!kids && pair.status === "changed")) {
      counts.changed++;
      if (pair.typeChanged) counts.types++;
      // A moved item that also changed is two differences on one row
      const id = difference();
      const left = linesOf(a, depth, commaA, rules.sortKeys);
      const right = linesOf(b, depth, commaB, rules.sortKeys);
      const range =
        a.type === "string" && b.type === "string" ? changedRange(a.source, b.source) : null;
      for (let n = 0; n < Math.max(left.length, right.length); n++) {
        const side = (lines: Line[], value: Value, changed: boolean, index: number) => {
          const line = lines[n];
          if (!line) return null;
          const cell: Line & Partial<Cell> = { ...line, mark: "chg" };
          if (n === 0) {
            cell.note = pair.typeChanged
              ? { kind: "type", type: value.type, changed }
              : movedNote(index);
            const marked = range?.[changed ? "b" : "a"];
            if (marked && marked.to > marked.from) {
              cell.highlight = { token: value.keySource === null ? 0 : 2, ...marked };
            }
          }
          return cell;
        };
        push(side(left, a, false, pair.aIndex), side(right, b, true, pair.bIndex), entry, id);
      }
      return;
    }

    if (!kids || !kids.length) {
      const line = (value: Value, comma: boolean, index: number) => ({
        depth,
        toks: linesOf(value, depth, comma, rules.sortKeys)[0]!.toks,
        mark,
        note: movedNote(index),
      });
      push(line(a, commaA, pair.aIndex), line(b, commaB, pair.bIndex), entry, diff);
      return;
    }

    const [open, close] = BRACKETS[a.type as "object" | "array"];
    const edge = (value: Value, toks: Token[], index?: number) => ({
      depth,
      toks: index === undefined ? toks : [...head(value), ...toks],
      mark,
      note: index === undefined ? undefined : movedNote(index),
    });
    push(edge(a, [punct(open)], pair.aIndex), edge(b, [punct(open)], pair.bIndex), entry, diff);

    // Whether another member follows on each side decides the commas
    const moreA: boolean[] = [];
    const moreB: boolean[] = [];
    for (let i = kids.length - 1, seenA = false, seenB = false; i >= 0; i--) {
      moreA[i] = seenA;
      moreB[i] = seenB;
      seenA ||= kids[i]!.a !== null;
      seenB ||= kids[i]!.b !== null;
    }
    const seen = new Map<string, number>();
    kids.forEach((kid, i) => {
      const key = (kid.a ?? kid.b)!.key;
      let segment: Path[number];
      if (key === null) segment = kid.a ? kid.aIndex : kid.bIndex;
      else {
        const nth = seen.get(key) ?? 0;
        seen.set(key, nth + 1);
        segment = { key, nth };
      }
      emit(kid, [...path, segment], depth + 1, moreA[i]!, moreB[i]!, mark, diff);
    });

    push(
      edge(a, [punct(close), ...tail(commaA)]),
      edge(b, [punct(close), ...tail(commaB)]),
      entry,
      diff,
    );
  };

  emit(root, [], 0, false, false, null, null);
  return { rows, entries, differences, counts };
}
