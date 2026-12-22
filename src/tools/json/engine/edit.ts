/**
 * Changes a document through its tokens, so every value that was not touched keeps its exact
 * text (big integers, trailing zeros, escapes). The result is laid out again with the given indent.
 */
import { joinLines, toLines } from "../../../lib/json/format.ts";
import { decodeString, readJson, type Token } from "../../../lib/json/tokens.ts";
import { sortKeys } from "./sort.ts";
import { buildTree, type Node } from "./tree.ts";
import type { TreeRow } from "./views.ts";

/** An array index, or the nth member with a key (documents may repeat keys) */
export type Segment = number | { key: string; nth: number };
export type Path = Segment[];

export type Edit =
  | { type: "set"; path: Path; source: string }
  | { type: "rename"; path: Path; name: string }
  | { type: "delete"; path: Path }
  | { type: "duplicate"; path: Path }
  | { type: "add"; path: Path; name: string; source: string }
  | { type: "mask"; path: Path }
  | { type: "maskKey"; key: string }
  | { type: "deleteKey"; key: string }
  | { type: "maskSensitive" };

export interface Edited {
  text: string;
  /** How many values or members changed */
  count: number;
  /** Where a new member went */
  added?: Path;
}

const comma = (): Token => ({ c: "p", x: "," });
const colon = (): Token => ({ c: "p", x: ":" });
const keyToken = (name: string): Token => ({ c: "k", x: JSON.stringify(name) });
const isComma = (t: Token | undefined) => t?.c === "p" && t.x === ",";

/** A value as typed: JSON if it reads as JSON, otherwise a string */
function valueTokens(source: string): Token[] {
  const parsed = readJson(source);
  return parsed.ok ? parsed.toks : [{ c: "s", x: JSON.stringify(source) }];
}

function child(node: Node, segment: Segment): Node | undefined {
  if (!node.kids) return undefined;
  if (typeof segment === "number") return node.isObject ? undefined : node.kids[segment];
  let seen = 0;
  return node.kids.find((kid) => kid.key === segment.key && seen++ === segment.nth);
}

const find = (root: Node, path: Path) =>
  path.reduce<Node | undefined>((node, segment) => node && child(node, segment), root);

/** The path of every tree row, in order */
export function pathsOf(rows: TreeRow[]): Path[] {
  const stack: { path: Path; seen: Map<string, number> | null }[] = [];
  return rows.map((row) => {
    stack.length = row.depth;
    const parent = stack[row.depth - 1];
    let path: Path = [];
    if (parent) {
      if (typeof row.name === "number") path = [...parent.path, row.name];
      else {
        const key = row.name!;
        const nth = parent.seen!.get(key) ?? 0;
        parent.seen!.set(key, nth + 1);
        path = [...parent.path, { key, nth }];
      }
    }
    stack.push({ path, seen: row.kind === "object" ? new Map() : null });
    return path;
  });
}

/** The path as a JSONPath, the way the query bar reads it */
export const jsonPath = (path: Path) =>
  path.reduce<string>((out, segment) => {
    if (typeof segment === "number") return `${out}[${segment}]`;
    const { key } = segment;
    return /^[A-Za-z_$][\w$]*$/.test(key)
      ? `${out}.${key}`
      : `${out}['${key.replace(/['\\]/g, "\\$&")}']`;
  }, "$");

const lay = (toks: Token[], indent: string) => joinLines(toLines(toks), indent);

export function formatDocument(text: string, indent: string, sorted: boolean): string | null {
  const parsed = readJson(text);
  return parsed.ok ? lay(sorted ? sortKeys(parsed.toks) : parsed.toks, indent) : null;
}

export function valueAt(text: string, path: Path, indent: string): string | null {
  const parsed = readJson(text);
  if (!parsed.ok) return null;
  const node = find(buildTree(parsed.toks), path);
  return node ? lay(parsed.toks.slice(node.start, node.end + 1), indent) : null;
}

/** Hides every string and number in a range; keys, booleans and null stay */
function mask(toks: Token[], node: Node): number {
  let count = 0;
  for (let i = node.start; i <= node.end; i++) {
    const t = toks[i]!;
    const hidden = t.c === "s" ? '"***"' : t.c === "n" ? "0" : t.x;
    if (hidden !== t.x) {
      toks[i] = { c: t.c, x: hidden };
      count++;
    }
  }
  return count;
}

// Names that say the value is private, compared without case, "_" or "-"
const SENSITIVE =
  /password|passwd|secret|token$|authorization|apikey|privatekey|cookie|sessionid|credential|email|phone|iban|cardnumber|cvv|cvc|^(pass|pwd|session|ssn|tckn)$/;
const JWT = /^eyJ[\w-]+\.[\w-]+\.[\w-]*$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sensitive = (node: Node) =>
  node.key !== null && SENSITIVE.test(node.key.toLowerCase().replace(/[_-]/g, ""));

/** Every node the test picks, without looking inside a picked one */
function pick(node: Node, test: (node: Node) => boolean, out: Node[] = []): Node[] {
  if (test(node)) out.push(node);
  else node.kids?.forEach((kid) => pick(kid, test, out));
  return out;
}

/** Removes a member together with the comma that belonged to it */
function cut(toks: Token[], node: Node, isMember: boolean) {
  let from = isMember ? node.start - 2 : node.start;
  let to = node.end;
  if (isComma(toks[to + 1])) to++;
  else if (isComma(toks[from - 1])) from--;
  toks.splice(from, to - from + 1);
}

function freeName(siblings: Node[], wanted: string) {
  const taken = new Set(siblings.map((s) => s.key));
  if (!taken.has(wanted)) return wanted;
  let n = 2;
  while (taken.has(`${wanted}${n}`)) n++;
  return `${wanted}${n}`;
}

/** The changed document, or null when the text or path is wrong or nothing would change */
export function applyEdit(text: string, edit: Edit, indent: string): Edited | null {
  const parsed = readJson(text);
  if (!parsed.ok) return null;
  const toks: Token[] = parsed.toks.map(({ c, x }) => ({ c, x }));
  const root = buildTree(toks);
  const done = (count: number, added?: Path): Edited | null =>
    count ? { text: lay(toks, indent), count, added } : null;

  switch (edit.type) {
    case "maskSensitive": {
      const found = pick(root, (node) => {
        if (sensitive(node)) return true;
        const t = toks[node.start]!;
        if (node.kids || t.c !== "s") return false;
        const value = decodeString(t.x);
        return JWT.test(value) || EMAIL.test(value);
      });
      return done(found.reduce((sum, node) => sum + mask(toks, node), 0));
    }
    case "maskKey": {
      const found = pick(root, (node) => node.key === edit.key);
      return done(found.reduce((sum, node) => sum + mask(toks, node), 0));
    }
    case "deleteKey": {
      const found = pick(root, (node) => node.key === edit.key);
      // From the end, so the positions still to be removed do not move
      for (const node of found.toReversed()) cut(toks, node, true);
      return done(found.length);
    }
  }

  const node = find(root, edit.path);
  if (!node) return null;
  if (edit.type === "mask") return done(mask(toks, node));

  if (edit.type === "add") {
    if (!node.kids) return null;
    const name = node.isObject ? freeName(node.kids, edit.name) : null;
    const member = [
      ...(node.kids.length ? [comma()] : []),
      ...(name === null ? [] : [keyToken(name), colon()]),
      ...valueTokens(edit.source),
    ];
    toks.splice(node.end, 0, ...member);
    const segment = name === null ? node.kids.length : { key: name, nth: 0 };
    return done(1, [...edit.path, segment]);
  }

  const parent = edit.path.length ? find(root, edit.path.slice(0, -1))! : null;
  const isMember = !!parent?.isObject;

  if (edit.type === "set") {
    const next = valueTokens(edit.source);
    const before = toks.slice(node.start, node.end + 1);
    const same = before.length === next.length && before.every((t, i) => t.x === next[i]!.x);
    if (same) return null;
    toks.splice(node.start, before.length, ...next);
    return done(1);
  }
  if (edit.type === "rename") {
    if (!isMember || edit.name === node.key) return null;
    toks[node.start - 2] = keyToken(edit.name);
    return done(1);
  }
  if (!parent) return null;
  if (edit.type === "delete") {
    cut(toks, node, isMember);
    return done(1);
  }
  const copy = toks.slice(isMember ? node.start - 2 : node.start, node.end + 1);
  let added: Path;
  if (isMember) {
    const name = freeName(parent.kids!, `${node.key}_copy`);
    copy[0] = keyToken(name);
    added = [...edit.path.slice(0, -1), { key: name, nth: 0 }];
  } else {
    added = [...edit.path.slice(0, -1), (edit.path.at(-1) as number) + 1];
  }
  toks.splice(node.end + 1, 0, comma(), ...copy);
  return done(1, added);
}
