/** Turns matched values into the rows of the aligned view, and lists the differences in them. */
import { jsonPath, type Path } from "../../../lib/json/path.ts";
import type { Token } from "../../../lib/json/tokens.ts";
import type { Pair, Rules } from "./match.ts";
import type { Value, ValueType } from "./values.ts";
import { writeValue } from "./write.ts";

export type Mark = "add" | "rem" | "chg" | "mov";

export type Note =
  | { kind: "index"; index: number }
  | { kind: "type"; type: ValueType; changed: boolean }
  | { kind: "ignored" };

export interface Cell {
  /** Line number in this column */
  no: number;
  depth: number;
  toks: Token[];
  mark: Mark | null;
  note?: Note;
  /** A value the rules leave out, though its two sides differ */
  ignored?: boolean;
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
  /** Members that differ but are left out by name */
  ignored: number;
}

/** One side of a difference, short enough to list */
export interface Preview {
  type: ValueType;
  text: string;
  masked: string;
}

/** One difference as the list view and the report tell it */
export interface Change {
  kind: Mark;
  typeChanged: boolean;
  /** Where it is, with array items named by their identity field */
  where: string;
  /** Where it is by position only, which gives nothing away */
  plain: string;
  /** For a moved item both hold its position */
  a: Preview | null;
  b: Preview | null;
}

export interface Layout {
  rows: Row[];
  entries: Entry[];
  /** The first row of each difference, in reading order */
  differences: number[];
  /** What each of those differences is */
  changes: Change[];
  counts: Counts;
  /** Names of the ignored fields that do differ */
  ignoredNames: string[];
}

interface Line {
  depth: number;
  toks: Token[];
}

export const punct = (x: string): Token => ({ c: "p", x });
export const BRACKETS = { object: ["{", "}"], array: ["[", "]"] } as const;
const byName = new Intl.Collator("en");

export const head = (value: Value): Token[] =>
  value.keySource === null ? [] : [{ c: "k", x: value.keySource }, punct(": ")];
export const tail = (comma: boolean) => (comma ? [punct(",")] : []);
const scalar = (value: Value): Token => ({
  c: (value.type === "null" ? "z" : value.type[0]!) as Token["c"],
  x: value.source,
});

/** One side's value laid out on its own */
export function linesOf(
  value: Value,
  depth: number,
  comma: boolean,
  sortKeys: boolean,
  out: Line[] = [],
) {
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

/** A value in a list or report is cut at this length */
const PREVIEW = 200;

const preview = (value: Value): Preview => ({
  type: value.type,
  text: writeValue(value, { limit: PREVIEW }),
  masked: writeValue(value, { limit: PREVIEW, mask: true }),
});
const position = (index: number): Preview => {
  const text = `[${index}]`;
  return { type: "number", text, masked: text };
};

/** A place in the document, spelled with and without identity fields */
interface Place {
  where: string;
  plain: string;
}
const written = (path: string) => path.replace(/^\./, "") || "$";

export function layOut(root: Pair, rules: Rules): Layout {
  const rows: Row[] = [];
  const entries: Entry[] = [];
  const differences: number[] = [];
  const changes: Change[] = [];
  const counts: Counts = { added: 0, removed: 0, changed: 0, moved: 0, types: 0, ignored: 0 };
  const ignoredNames = new Set<string>();
  let leftNo = 0;
  let rightNo = 0;

  const difference = (
    kind: Mark,
    place: Place,
    a: Preview | null,
    b: Preview | null,
    typeChanged = false,
  ) => {
    changes.push({
      kind,
      typeChanged,
      where: written(place.where),
      plain: written(place.plain),
      a,
      b,
    });
    return differences.push(rows.length) - 1;
  };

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
    place: Place,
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
    pair.entry = entry;

    if (pair.status === "ignored") {
      counts.ignored++;
      ignoredNames.add((a ?? b)!.key!);
      const left = a ? linesOf(a, depth, commaA, rules.sortKeys) : [];
      const right = b ? linesOf(b, depth, commaB, rules.sortKeys) : [];
      for (let n = 0; n < Math.max(left.length, right.length); n++) {
        const side = (line: Line | undefined) =>
          line
            ? {
                ...line,
                mark,
                ignored: true,
                note: n === 0 ? ({ kind: "ignored" } as const) : undefined,
              }
            : null;
        push(side(left[n]), side(right[n]), entry, diff);
      }
      return;
    }

    if (!a || !b) {
      // A null that counts as missing is shown where it is written, unmarked
      let own = mark;
      let id = diff;
      if (pair.status !== "same") {
        own = a ? "rem" : "add";
        counts[a ? "removed" : "added"]++;
        const value = preview((a ?? b)!);
        id = difference(own, place, a ? value : null, b ? value : null);
        pair.diff = id;
      }
      for (const line of linesOf((a ?? b)!, depth, a ? commaA : commaB, rules.sortKeys)) {
        const cell = { ...line, mark: own };
        push(a ? cell : null, b ? cell : null, entry, id);
      }
      return;
    }

    if (pair.moved) {
      counts.moved++;
      diff = difference("mov", place, position(pair.aIndex), position(pair.bIndex));
      pair.movedDiff = diff;
      mark = "mov";
    }
    const movedNote = (index: number): Note | undefined =>
      pair.moved ? { kind: "index", index } : undefined;

    if (pair.typeChanged || (!kids && pair.status === "changed")) {
      counts.changed++;
      if (pair.typeChanged) counts.types++;
      // A moved item that also changed is two differences on one row
      const id = difference("chg", place, preview(a), preview(b), pair.typeChanged);
      pair.diff = id;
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
      const plain = place.plain + jsonPath([segment]).slice(1);
      const named = kid.tag
        ? `${place.where}[${kid.tag}]`
        : place.where + jsonPath([segment]).slice(1);
      emit(
        kid,
        [...path, segment],
        { where: named, plain },
        depth + 1,
        moreA[i]!,
        moreB[i]!,
        mark,
        diff,
      );
    });

    push(
      edge(a, [punct(close), ...tail(commaA)]),
      edge(b, [punct(close), ...tail(commaB)]),
      entry,
      diff,
    );
  };

  emit(root, [], { where: "", plain: "" }, 0, false, false, null, null);
  return { rows, entries, differences, changes, counts, ignoredNames: [...ignoredNames] };
}
