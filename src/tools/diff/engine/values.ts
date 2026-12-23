/**
 * A document as a tree of values. Values that mean the same get the same id, whatever their
 * spelling, key order or layout: 1.0 and 1, "A" and "\u0041".
 */
import { decodeString, type ParsedJson } from "../../../lib/json/tokens.ts";
import { buildTree, type Node } from "../../../lib/json/tree.ts";

export type ValueType = "object" | "array" | "string" | "number" | "boolean" | "null";

export interface Value {
  type: ValueType;
  /** Values that are equal under the rules share it */
  id: number;
  /** Values that are written to mean the same share it, whatever the rules leave out */
  own: number;
  /** The key this value sits under, decoded and as written; null outside objects */
  key: string | null;
  keySource: string | null;
  /** The value as written; containers have only their bracket here */
  source: string;
  /** Where the value starts and ends in its document */
  from: number;
  to: number;
  kids: Value[] | null;
}

/** Hands out ids: the same signature always gets the same one */
export type Ids = (signature: string) => number;

export function createIds(): Ids {
  const known = new Map<string, number>();
  return (signature) => {
    let id = known.get(signature);
    if (id === undefined) known.set(signature, (id = known.size));
    return id;
  };
}

/** Exact, without floating point: 12.50e1 and 125 are one number, two long integers never are */
export function canonicalNumber(source: string): string {
  const [, sign, whole, fraction = "", power = "0"] =
    /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(source)!;
  const digits = (whole! + fraction).replace(/^0+/, "");
  const trimmed = digits.replace(/0+$/, "");
  if (!trimmed) return "0";
  const exponent =
    BigInt(power!) - BigInt(fraction.length) + BigInt(digits.length - trimmed.length);
  return `${sign}${trimmed}e${exponent}`;
}

const KINDS = { s: "string", n: "number", b: "boolean", z: "null" } as const;

/** What the rules leave out of equality */
export interface Equality {
  ignoreOrder: boolean;
  ignored: readonly string[];
  structureOnly: boolean;
  nullMissing: boolean;
}

export const EXACT: Equality = {
  ignoreOrder: false,
  ignored: [],
  structureOnly: false,
  nullMissing: false,
};

/** Whether an object member takes part in deciding if two objects are equal */
export const counts = (member: Value, rules: Equality) =>
  !rules.ignored.includes(member.key!) && !(rules.nullMissing && member.type === "null");

export function readValues(doc: ParsedJson, ids: Ids, rules: Equality): Value {
  const { toks } = doc;
  const ignored = new Set(rules.ignored);
  const loose = rules.structureOnly || rules.nullMissing || ignored.size > 0;

  const signatureOf = (isObject: boolean, kids: Value[], pick: (kid: Value) => number) => {
    if (isObject) {
      // Sorting is stable, so repeated keys keep their order among themselves
      const members = kids.map((kid) => `${kid.key!.length}:${kid.key}=${pick(kid)}`);
      return `{${members.sort().join(",")}`;
    }
    const items = kids.map(pick);
    return `[${(rules.ignoreOrder ? items.sort((a, b) => a - b) : items).join(",")}`;
  };

  const read = (node: Node, inObject: boolean): Value => {
    const first = toks[node.start]!;
    const last = toks[node.end]!;
    const base = {
      key: node.key,
      // An object member is written key, colon, value
      keySource: inObject ? toks[node.start - 2]!.x : null,
      source: first.x,
      from: first.p,
      to: last.p + last.x.length,
    };
    if (!node.kids) {
      const type = KINDS[first.c as keyof typeof KINDS];
      const meaning =
        type === "string"
          ? decodeString(first.x)
          : type === "number"
            ? canonicalNumber(first.x)
            : first.x;
      const own = ids(`${first.c}${meaning}`);
      return { ...base, type, own, id: rules.structureOnly ? ids(first.c) : own, kids: null };
    }
    const kids = node.kids.map((kid) => read(kid, node.isObject));
    const own = ids(signatureOf(node.isObject, kids, (kid) => kid.own));
    let id = own;
    if (loose) {
      const counted = node.isObject
        ? kids.filter(
            (kid) => !ignored.has(kid.key!) && !(rules.nullMissing && kid.type === "null"),
          )
        : kids;
      id = ids(signatureOf(node.isObject, counted, (kid) => kid.id));
    }
    return { ...base, type: node.isObject ? "object" : "array", own, id, kids };
  };

  return read(buildTree(toks), false);
}
