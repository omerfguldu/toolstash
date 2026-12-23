/** Applies a JSON Patch (RFC 6902) to a document, keeping how its values are spelled. */
import { joinLines, toLines } from "../../../lib/json/format.ts";
import { decodeString, readJson, type ParsedJson } from "../../../lib/json/tokens.ts";
import { createIds, EXACT, readValues, type Value } from "./values.ts";
import { writeValue } from "./write.ts";

const OPS = ["add", "remove", "replace", "move", "copy", "test"] as const;
type Op = (typeof OPS)[number];

/** Why an operation failed: nothing there, another value than tested for, or not well formed */
export type Reason = "missing" | "test" | "incomplete" | "inside";

export type Applied =
  | { ok: true; text: string }
  | { ok: false; operation: number; op: string; path: string; reason: Reason };

const read = (doc: ParsedJson) => readValues(doc, createIds(), EXACT);

const member = (value: Value, name: string) => value.kids?.findLast((kid) => kid.key === name);
const textOf = (value: Value | undefined) =>
  value?.type === "string" ? decodeString(value.source) : null;
const isPointer = (path: string | null) => path !== null && (!path || path.startsWith("/"));

function operationsIn(root: Value) {
  if (root.type !== "array" || !root.kids!.length) return null;
  const operations = root.kids!.map((item) => ({
    item,
    op: textOf(member(item, "op")) as Op,
    path: textOf(member(item, "path")),
  }));
  return operations.every(({ op, path }) => OPS.includes(op) && isPointer(path))
    ? operations
    : null;
}

/** How many operations a document holds, when it reads as a patch */
export function countOperations(doc: ParsedJson) {
  // Most documents are told apart by their first tokens, without building a tree
  if (doc.toks[0]?.x !== "[" || doc.toks[1]?.x !== "{") return null;
  return operationsIn(read(doc))?.length ?? null;
}

const clone = (value: Value): Value => ({
  ...value,
  kids: value.kids && value.kids.map(clone),
});

/** Two values meaning the same, whatever their key order and spelling of numbers */
function signature(value: Value): string {
  if (!value.kids) return String(value.own);
  const parts = value.kids.map((kid) =>
    value.type === "object" ? `${JSON.stringify(kid.key)}:${signature(kid)}` : signature(kid),
  );
  return value.type === "object" ? `{${parts.sort().join()}}` : `[${parts.join()}]`;
}

const segments = (pointer: string) =>
  pointer
    .split("/")
    .slice(1)
    .map((part) => part.replaceAll("~1", "/").replaceAll("~0", "~"));

const position = (key: string, most: number) =>
  /^(0|[1-9]\d*)$/.test(key) && Number(key) <= most ? Number(key) : -1;

/** Where a key sits among the children of a container; -1 when it does not */
function find(holder: Value, key: string) {
  if (holder.type === "array") return position(key, holder.kids!.length - 1);
  return holder.kids!.findLastIndex((kid) => kid.key === key);
}

class Failure {
  reason: Reason;
  constructor(reason: Reason) {
    this.reason = reason;
  }
}

function run(root: Value) {
  const document = { root };

  const holderOf = (parts: string[]) => {
    let node = document.root;
    for (const part of parts.slice(0, -1)) {
      const at = node.kids ? find(node, part) : -1;
      if (at < 0) throw new Failure("missing");
      node = node.kids![at]!;
    }
    if (!node.kids) throw new Failure("missing");
    return node;
  };
  const get = (pointer: string) => {
    const parts = segments(pointer);
    if (!parts.length) return document.root;
    const holder = holderOf(parts);
    const at = find(holder, parts.at(-1)!);
    if (at < 0) throw new Failure("missing");
    return holder.kids![at]!;
  };
  const remove = (pointer: string) => {
    const parts = segments(pointer);
    if (!parts.length) throw new Failure("missing");
    const holder = holderOf(parts);
    const at = find(holder, parts.at(-1)!);
    if (at < 0) throw new Failure("missing");
    return holder.kids!.splice(at, 1)[0]!;
  };
  /** A value takes on the key of the place it goes to */
  const under = (value: Value, key: string | null): Value => ({
    ...value,
    key,
    keySource: key === null ? null : JSON.stringify(key),
  });
  const add = (pointer: string, value: Value) => {
    const parts = segments(pointer);
    if (!parts.length) return void (document.root = under(value, null));
    const holder = holderOf(parts);
    const key = parts.at(-1)!;
    if (holder.type === "object") {
      const at = find(holder, key);
      if (at < 0) holder.kids!.push(under(value, key));
      else holder.kids![at] = under(value, key);
      return;
    }
    const at = key === "-" ? holder.kids!.length : position(key, holder.kids!.length);
    if (at < 0) throw new Failure("missing");
    holder.kids!.splice(at, 0, under(value, null));
  };

  return { document, get, remove, add };
}

/** All operations or none: the text comes back only when every one of them applies */
export function applyPatch(source: ParsedJson, patch: ParsedJson): Applied | null {
  const ids = createIds();
  const operations = operationsIn(readValues(patch, ids, EXACT));
  if (!operations) return null;
  const { document, get, remove, add } = run(clone(readValues(source, ids, EXACT)));

  for (const [i, { item, op, path }] of operations.entries()) {
    const at = path!;
    try {
      const value = member(item, "value");
      const from = textOf(member(item, "from"));
      const needsValue = op === "add" || op === "replace" || op === "test";
      const needsFrom = op === "move" || op === "copy";
      if (needsValue && !value) throw new Failure("incomplete");
      if (needsFrom && !isPointer(from)) throw new Failure("incomplete");

      if (op === "add") add(at, clone(value!));
      else if (op === "remove") remove(at);
      else if (op === "replace") {
        const old = get(at);
        if (!at) add(at, clone(value!));
        else Object.assign(old, { ...clone(value!), key: old.key, keySource: old.keySource });
      } else if (op === "copy") add(at, clone(get(from!)));
      else if (op === "move") {
        if (at.startsWith(`${from!}/`)) throw new Failure("inside");
        if (at !== from) add(at, remove(from!));
        else get(at);
      } else if (signature(get(at)) !== signature(value!)) throw new Failure("test");
    } catch (failure) {
      if (!(failure instanceof Failure)) throw failure;
      return { ok: false, operation: i + 1, op, path: at, reason: failure.reason };
    }
  }

  const written = readJson(writeValue(document.root));
  return written.ok ? { ok: true, text: joinLines(toLines(written.toks), "  ") } : null;
}
