/** Row data for the tree and table views. */
import { joinTokens } from "../../../lib/json/format.ts";
import { decodeString, type Token, type TokenKind } from "../../../lib/json/tokens.ts";
import type { Node } from "../../../lib/json/tree.ts";

export interface TreeRow {
  depth: number;
  /** Key or array index; null for the top value */
  name: string | number | null;
  kind: TokenKind | "object" | "array";
  /** Source text of a scalar, "" for containers */
  value: string;
  /** Number of children of a container */
  size: number;
  /** Index of the first row after this node's descendants */
  end: number;
}

export function treeRows(toks: Token[], root: Node): TreeRow[] {
  const rows: TreeRow[] = [];
  const visit = (node: Node, depth: number, name: TreeRow["name"]) => {
    const first = toks[node.start]!;
    const row: TreeRow = {
      depth,
      name,
      kind: node.kids ? (node.isObject ? "object" : "array") : first.c,
      value: node.kids ? "" : first.x,
      size: node.kids?.length ?? 0,
      end: 0,
    };
    rows.push(row);
    node.kids?.forEach((kid, i) => visit(kid, depth + 1, node.isObject ? kid.key : i));
    row.end = rows.length;
  };
  visit(root, 0, null);
  return rows;
}

export interface Cell {
  kind: TokenKind | "none";
  text: string;
}

export interface Table {
  /** "key-value" for a single object, "columns" for an array of objects, "items" for any other array */
  shape: "key-value" | "columns" | "items";
  columns: string[];
  rows: Cell[][];
}

const BLANK: Cell = { kind: "none", text: "" };

export function tableOf(toks: Token[], root: Node): Table {
  const cell = (node: Node | undefined): Cell => {
    if (!node) return BLANK;
    const first = toks[node.start]!;
    if (node.kids) return { kind: "x", text: joinTokens(toks.slice(node.start, node.end + 1)) };
    return { kind: first.c, text: first.c === "s" ? decodeString(first.x) : first.x };
  };

  if (root.kids && root.isObject) {
    return {
      shape: "key-value",
      columns: [],
      rows: root.kids.map((kid) => [{ kind: "k", text: kid.key! }, cell(kid)]),
    };
  }

  const items = root.kids ?? [root];
  if (items.length && items.every((item) => item.isObject)) {
    const columns = new Set<string>();
    for (const item of items) for (const kid of item.kids!) columns.add(kid.key!);
    const names = [...columns];
    return {
      shape: "columns",
      columns: names,
      rows: items.map((item) => {
        const byKey = new Map(item.kids!.map((kid) => [kid.key!, kid]));
        return names.map((name) => cell(byKey.get(name)));
      }),
    };
  }

  return {
    shape: "items",
    columns: [],
    rows: items.map((item, i) => [{ kind: "n", text: String(i) }, cell(item)]),
  };
}
