/**
 * A copy of one document in an order of its own: keys A to Z, plain arrays by value and arrays of
 * objects by the field that identifies their items. The input stays as it is.
 */
import { joinLines, toLines } from "../../../lib/json/format.ts";
import { decodeString, readJson } from "../../../lib/json/tokens.ts";
import { AUTO, identifies } from "./match.ts";
import { createIds, EXACT, readValues, type Value } from "./values.ts";
import { writeValue } from "./write.ts";

const words = new Intl.Collator("en");
const RANK = { null: 0, boolean: 1, number: 2, string: 3, object: 4, array: 5 };

function byValue(a: Value, b: Value): number {
  if (a.type !== b.type) return RANK[a.type] - RANK[b.type];
  if (a.type === "number") return Number(a.source) - Number(b.source);
  if (a.type === "string") return words.compare(decodeString(a.source), decodeString(b.source));
  return a.source.localeCompare(b.source);
}

const member = (item: Value, field: string) => item.kids!.find((kid) => kid.key === field)!;

function order(match: string) {
  return (value: Value): Value[] => {
    const kids = value.kids!;
    if (value.type === "object") return [...kids].sort((a, b) => words.compare(a.key!, b.key!));
    if (kids.every((kid) => !kid.kids)) return [...kids].sort(byValue);
    const chosen = match !== "auto" && match !== "none" ? [match] : AUTO;
    const field = chosen.find((name) => identifies(kids, name));
    // Nothing to go by: the items stay where they are
    if (!field) return kids;
    return [...kids].sort((a, b) => byValue(member(a, field), member(b, field)));
  };
}

export function sortedCopy(text: string, match: string): string | null {
  const doc = readJson(text);
  if (!doc.ok) return null;
  const written = writeValue(readValues(doc, createIds(), EXACT), { order: order(match) });
  const sorted = readJson(written);
  return sorted.ok ? joinLines(toLines(sorted.toks), "  ") : null;
}

/** The patch as a document; values keep the spelling they have in the target */
export function writePatch(
  operations: readonly { op: string; path: string; from?: string; value?: string }[],
): string {
  const items = operations.map(({ op, path, from, value }) => {
    const members = [`"op":${JSON.stringify(op)}`];
    if (from !== undefined) members.push(`"from":${JSON.stringify(from)}`);
    members.push(`"path":${JSON.stringify(path)}`);
    if (value !== undefined) members.push(`"value":${value}`);
    return `{${members.join(",")}}`;
  });
  const parsed = readJson(`[${items.join(",")}]`);
  return parsed.ok ? joinLines(toLines(parsed.toks), "  ") : "[]";
}
