/** Everything the screen needs for two inputs and one set of rules. Runs in a worker. */
import { locateError, type JsonError } from "../../../lib/json/explain.ts";
import { repairJson } from "../../../lib/json/repair.ts";
import { readJson, type ParsedJson, type ParseFailure } from "../../../lib/json/tokens.ts";
import { countOperations } from "./apply.ts";
import { compareValues, type Pair, type Rules } from "./match.ts";
import { mergePairs } from "./merge.ts";
import { makePatch, type Operation } from "./patch.ts";
import { layOut, type Layout } from "./rows.ts";
import { createIds, readValues } from "./values.ts";

export type Side =
  | { status: "empty" }
  | { status: "error"; error: JsonError; repair: string | null }
  | { status: "ok"; size: number };

export interface Diff extends Layout {
  /** Tells one comparison from the next, so a choice is never applied to another */
  stamp: number;
  /** What turns the source into the target, as far as the rules see a difference */
  patch: Operation[];
  /** Fields that could identify array items, for the "match by" choice */
  fields: string[];
}

export interface Result {
  source: Side;
  target: Side;
  /** How many operations the target holds, when it is a patch for the source */
  operations: number | null;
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
  let made = 0;
  /** The pairs of the last comparison, which merging walks */
  let last: { stamp: number; root: Pair; rules: Rules } | null = null;

  function compare(source: string, target: string, rules: Rules): Result {
    const a = readSource(source);
    const b = readTarget(target);
    const result: Result = { source: a.side, target: b.side, operations: null, diff: null };
    if (!a.doc?.ok || !b.doc?.ok) return result;
    const operations = countOperations(b.doc);
    if (operations !== null && countOperations(a.doc) === null) result.operations = operations;

    const ids = createIds();
    const fields = new Set<string>();
    const root = compareValues(
      readValues(a.doc, ids, rules),
      readValues(b.doc, ids, rules),
      rules,
      fields,
    );
    const stamp = ++made;
    const layout = layOut(root, rules);
    result.diff = { ...layout, stamp, patch: makePatch(root, rules), fields: [...fields] };
    last = { stamp, root, rules };
    return result;
  }

  /** The source with the taken differences applied; nothing for a comparison that is gone */
  const merge = (stamp: number, take: number[]) =>
    last?.stamp === stamp ? mergePairs(last.root, last.rules, new Set(take)) : null;

  return Object.assign(compare, { merge });
}
