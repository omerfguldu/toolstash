/** Everything the screen needs for two inputs and one set of rules. Runs in a worker. */
import { locateError, type JsonError } from "../../../lib/json/explain.ts";
import { repairJson } from "../../../lib/json/repair.ts";
import { readJson, type ParsedJson, type ParseFailure } from "../../../lib/json/tokens.ts";
import { compareValues, type Rules } from "./match.ts";
import { makePatch, type Operation } from "./patch.ts";
import { layOut, type Layout } from "./rows.ts";
import { createIds, readValues } from "./values.ts";

export type Side =
  | { status: "empty" }
  | { status: "error"; error: JsonError; repair: string | null }
  | { status: "ok"; size: number };

export interface Diff extends Layout {
  /** What turns the source into the target, as far as the rules see a difference */
  patch: Operation[];
  /** Fields that could identify array items, for the "match by" choice */
  fields: string[];
}

export interface Result {
  source: Side;
  target: Side;
  /** Only when both sides can be read */
  diff: Diff | null;
}

const byteSize = (text: string) => new TextEncoder().encode(text).length;

function createReader() {
  let cache: { text: string; doc: ParsedJson | ParseFailure | null; side: Side } | null = null;
  return (text: string) => {
    if (cache?.text === text) return cache;
    if (!text.trim()) return (cache = { text, doc: null, side: { status: "empty" } });
    const doc = readJson(text);
    const side: Side = doc.ok
      ? { status: "ok", size: byteSize(text) }
      : { status: "error", error: locateError(text, doc), repair: repairJson(text) };
    return (cache = { text, doc, side });
  };
}

/** Keeps each parsed document, so a changed rule or a changed other side does not read it again */
export function createComparer() {
  const readSource = createReader();
  const readTarget = createReader();

  return function compare(source: string, target: string, rules: Rules): Result {
    const a = readSource(source);
    const b = readTarget(target);
    const result: Result = { source: a.side, target: b.side, diff: null };
    if (!a.doc?.ok || !b.doc?.ok) return result;

    const ids = createIds();
    const fields = new Set<string>();
    const root = compareValues(
      readValues(a.doc, ids, rules),
      readValues(b.doc, ids, rules),
      rules,
      fields,
    );
    result.diff = { ...layOut(root, rules), patch: makePatch(root, rules), fields: [...fields] };
    return result;
  };
}
