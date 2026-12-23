/**
 * Decides which value of one document answers to which value of the other: object members by key,
 * array items by an identity field, otherwise by content, otherwise by position.
 */
import { within } from "./number.ts";
import { counts, type Equality, type Value } from "./values.ts";

export interface Rules extends Equality {
  sortKeys: boolean;
  /** "auto", "none" or the name of the field that identifies array items */
  match: string;
  /** Names of object members whose values do not count, wherever they are */
  ignored: string[];
}

export interface Pair {
  a: Value | null;
  b: Value | null;
  /** "ignored": a member left out by name, whose two sides do differ */
  status: "same" | "changed" | "added" | "removed" | "ignored";
  /** Both sides are there and are different kinds of value */
  typeChanged: boolean;
  /** The item kept its identity but not its place in the array */
  moved: boolean;
  /** Position among the siblings on each side */
  aIndex: number;
  bIndex: number;
  /** Matched children of two containers of one kind */
  kids: Pair[] | null;
  /** An array item named by its identity field, such as id=1 */
  tag?: string;
  /** Set when the rows are laid out: the value's place among them, and its differences */
  entry?: number;
  diff?: number;
  movedDiff?: number;
}

/** Array item index on one side to index on the other */
type Links = Map<number, number>;

/** Fields that identify items on their own; the last one only when some value is on both sides */
export const AUTO = ["id", "key", "name"];
/** Above this many combinations, items between two anchors are paired by position */
const DP_LIMIT = 40_000;
const CROSS_LIMIT = 250_000;

const memberNamed = (item: Value, field: string) =>
  item.type === "object" ? item.kids!.find((kid) => kid.key === field) : undefined;

const scalarField = (item: Value, field: string) => {
  const found = memberNamed(item, field);
  return found && !found.kids ? found.identity : undefined;
};

/** Two numbers the tolerance lets through */
const near = (a: Value, b: Value, rules: Rules) =>
  !!rules.tolerance &&
  a.type === "number" &&
  b.type === "number" &&
  within(a.source, b.source, rules.tolerance);

/** Equal under the rules, tolerance included, which ids cannot express */
function alike(a: Value, b: Value, rules: Rules): boolean {
  if (a.id === b.id) return true;
  if (a.type !== b.type) return false;
  if (!a.kids) return near(a, b!, rules);
  const mine = a.type === "object" ? a.kids.filter((kid) => counts(kid, rules)) : a.kids;
  const theirs = a.type === "object" ? b.kids!.filter((kid) => counts(kid, rules)) : b.kids!;
  if (mine.length !== theirs.length) return false;
  if (a.type === "array") return mine.every((kid, i) => alike(kid, theirs[i]!, rules));
  const byKey = new Map(theirs.map((kid) => [kid.key, kid]));
  return mine.every((kid) => {
    const other = byKey.get(kid.key);
    return !!other && alike(kid, other, rules);
  });
}

/** Items only the tolerance makes equal, from anywhere in the other array */
function linkNear(a: Value[], b: Value[], links: Links, used: Set<number>, rules: Rules) {
  const left = a.map((_, i) => i).filter((i) => !links.has(i));
  const right = b.map((_, j) => j).filter((j) => !used.has(j));
  if (left.length * right.length > CROSS_LIMIT) return;
  for (const i of left) {
    const j = right.find((n) => !used.has(n) && alike(a[i]!, b[n]!, rules));
    if (j === undefined) continue;
    links.set(i, j);
    used.add(j);
  }
}

/** Every item is an object with its own value for the field */
export function identifies(items: Value[], field: string) {
  const seen = new Set<number>();
  return items.every((item) => {
    const id = scalarField(item, field);
    if (id === undefined || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function identityField(a: Value[], b: Value[], rules: Rules): string | null {
  const { match } = rules;
  if (match === "none") return null;
  if (match !== "auto") return match;
  if (!a.length || !b.length) return null;
  const found = AUTO.find((field) => {
    // A field whose values do not count cannot tell who is who
    if (rules.ignored.includes(field)) return false;
    if (!identifies(a, field) || !identifies(b, field)) return false;
    if (field !== "name") return true;
    const values = new Set(a.map((item) => scalarField(item, field)));
    return b.some((item) => values.has(scalarField(item, field)));
  });
  return found ?? null;
}

/** Offered in the "match by" choice: scalar fields that tell the items of an array apart */
function noteFields(a: Value[], b: Value[], fields: Set<string>) {
  for (const items of [a, b]) {
    for (const kid of items[0]?.kids ?? []) {
      if (kid.key !== null && !fields.has(kid.key) && identifies(items, kid.key)) {
        fields.add(kid.key);
      }
    }
  }
}

/** Links items with equal keys, in order where a key repeats */
function linkBy(
  a: Value[],
  b: Value[],
  keyA: (item: Value) => unknown,
  keyB: (item: Value) => unknown,
  links: Links,
  used: Set<number>,
) {
  const queues = new Map<unknown, number[]>();
  b.forEach((item, j) => {
    const key = keyB(item);
    if (key === undefined || used.has(j)) return;
    const queue = queues.get(key);
    if (queue) queue.push(j);
    else queues.set(key, [j]);
  });
  a.forEach((item, i) => {
    if (links.has(i)) return;
    const key = keyA(item);
    const j = key === undefined ? undefined : queues.get(key)?.shift();
    if (j === undefined) return;
    links.set(i, j);
    used.add(j);
  });
}

/**
 * The largest set of links that keep their order, as indexes of the first side. Where two sets are
 * as large, the one with the earlier items stays, so the later item is the one that moved.
 */
export function stableLinks(links: Links): Set<number> {
  const from = [...links.keys()].sort((x, y) => y - x);
  // Longest increasing run, read backwards with the sign flipped
  const values = from.map((i) => -links.get(i)!);
  const tails: number[] = [];
  const before: number[] = [];
  values.forEach((value, n) => {
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (values[tails[mid]!]! < value) low = mid + 1;
      else high = mid;
    }
    before[n] = low ? tails[low - 1]! : -1;
    tails[low] = n;
  });
  const stable = new Set<number>();
  for (let n = tails.at(-1) ?? -1; n >= 0; n = before[n]!) stable.add(from[n]!);
  return stable;
}

/** How likely two items are one item that changed; 0 means they are not */
function similarity(a: Value, b: Value, rules: Rules): number {
  if (a.id === b.id) return 1;
  if (near(a, b, rules)) return 0.99;
  if (a.type === "object" && b.type === "object") {
    const mine = a.kids!.filter((kid) => counts(kid, rules));
    const other = new Map(b.kids!.filter((kid) => counts(kid, rules)).map((kid) => [kid.key, kid]));
    const keys = new Set([...mine.map((kid) => kid.key), ...other.keys()]).size;
    let shared = 0;
    let equal = 0;
    for (const kid of mine) {
      if (!other.has(kid.key)) continue;
      shared++;
      const match = other.get(kid.key)!;
      if (match.id === kid.id || near(kid, match, rules)) equal++;
    }
    if (!keys) return 1;
    return shared / keys < 0.5 ? 0 : 0.1 + (0.9 * equal) / keys;
  }
  if (a.type === "array" && b.type === "array") {
    const other = new Set(b.kids!.map((kid) => kid.id));
    const common = a.kids!.filter((kid) => other.has(kid.id)).length;
    return 0.1 + (0.9 * common) / Math.max(a.kids!.length, b.kids!.length, 1);
  }
  if (a.kids || b.kids) return 0;
  return a.type === b.type ? 0.2 : 0.1;
}

/** Pairs the unlinked items between two anchors, keeping their order */
function alignGap(
  a: Value[],
  b: Value[],
  gapA: number[],
  gapB: number[],
  links: Links,
  rules: Rules,
) {
  const rows = gapA.length;
  const cols = gapB.length;
  if (!rows || !cols) return;
  if (rows * cols > DP_LIMIT) {
    for (let n = 0; n < Math.min(rows, cols); n++) {
      if (similarity(a[gapA[n]!]!, b[gapB[n]!]!, rules) > 0) links.set(gapA[n]!, gapB[n]!);
    }
    return;
  }
  const scores = gapA.map((i) => gapB.map((j) => similarity(a[i]!, b[j]!, rules)));
  // best[x][y]: the highest total from item x of one gap and item y of the other onwards
  const best = Array.from({ length: rows + 1 }, () => new Float64Array(cols + 1));
  for (let x = rows - 1; x >= 0; x--) {
    for (let y = cols - 1; y >= 0; y--) {
      const score = scores[x]![y]!;
      best[x]![y] = Math.max(
        best[x + 1]![y]!,
        best[x]![y + 1]!,
        score > 0 ? score + best[x + 1]![y + 1]! : 0,
      );
    }
  }
  for (let x = 0, y = 0; x < rows && y < cols;) {
    const score = scores[x]![y]!;
    if (score > 0 && best[x]![y] === score + best[x + 1]![y + 1]!) {
      links.set(gapA[x]!, gapB[y]!);
      x++;
      y++;
    } else if (best[x]![y] === best[x + 1]![y]!) x++;
    else y++;
  }
}

/** Items that both moved and changed: the closest of what is left, from anywhere in the array */
function alignAcross(a: Value[], b: Value[], links: Links, used: Set<number>, rules: Rules) {
  const left = a.map((_, i) => i).filter((i) => !links.has(i) && a[i]!.kids);
  const right = b.map((_, j) => j).filter((j) => !used.has(j) && b[j]!.kids);
  if (left.length * right.length > CROSS_LIMIT) return;
  const close: [number, number, number][] = [];
  for (const i of left) {
    for (const j of right) {
      const score = similarity(a[i]!, b[j]!, rules);
      // At least half of the members are the same
      if (score >= 0.55) close.push([score, i, j]);
    }
  }
  for (const [, i, j] of close.sort((x, y) => y[0] - x[0])) {
    if (links.has(i) || used.has(j)) continue;
    links.set(i, j);
    used.add(j);
  }
}

function linkItems(a: Value[], b: Value[], rules: Rules, field: string | null): Links {
  const links: Links = new Map();
  const used = new Set<number>();

  if (field !== null) {
    linkBy(
      a,
      b,
      (item) => scalarField(item, field),
      (item) => scalarField(item, field),
      links,
      used,
    );
  }

  // Items the field says nothing about are matched by what they hold
  const byContent = (item: Value) =>
    field === null || scalarField(item, field) === undefined ? item : undefined;
  linkBy(
    a,
    b,
    (item) => byContent(item)?.id,
    (item) => byContent(item)?.id,
    links,
    used,
  );

  if (rules.tolerance) linkNear(a, b, links, used, rules);

  const anchors = [...stableLinks(links)].sort((x, y) => x - y);
  let lastA = -1;
  let lastB = -1;
  for (const end of [...anchors, a.length]) {
    const endB = end === a.length ? b.length : links.get(end)!;
    const gapA: number[] = [];
    const gapB: number[] = [];
    for (let i = lastA + 1; i < end; i++) if (!links.has(i) && byContent(a[i]!)) gapA.push(i);
    for (let j = lastB + 1; j < endB; j++) if (!used.has(j) && byContent(b[j]!)) gapB.push(j);
    alignGap(a, b, gapA, gapB, links, rules);
    for (const i of gapA) if (links.has(i)) used.add(links.get(i)!);
    lastA = end;
    lastB = endB;
  }

  if (field === null) alignAcross(a, b, links, used, rules);
  return links;
}

/** Object members by key; the nth of a repeated key answers to the nth */
function linkMembers(a: Value[], b: Value[]): Links {
  const links: Links = new Map();
  linkBy(
    a,
    b,
    (member) => member.key,
    (member) => member.key,
    links,
    new Set(),
  );
  return links;
}

const byName = new Intl.Collator("en");

export function compareValues(a: Value, b: Value, rules: Rules, fields: Set<string>): Pair {
  return pairUp(a, b, 0, 0, false, rules, fields);
}

function lone(value: Value, side: "a" | "b", index: number): Pair {
  return {
    a: side === "a" ? value : null,
    b: side === "b" ? value : null,
    status: side === "a" ? "removed" : "added",
    typeChanged: false,
    moved: false,
    aIndex: index,
    bIndex: index,
    kids: null,
  };
}

function pairUp(
  a: Value,
  b: Value,
  aIndex: number,
  bIndex: number,
  moved: boolean,
  rules: Rules,
  fields: Set<string>,
): Pair {
  const pair: Pair = {
    a,
    b,
    status: "same",
    typeChanged: a.type !== b.type,
    moved,
    aIndex,
    bIndex,
    kids: null,
  };
  if (pair.typeChanged || !a.kids || !b.kids) {
    pair.status = a.id === b.id || near(a, b, rules) ? "same" : "changed";
    return pair;
  }

  const isArray = a.type === "array";
  if (isArray) noteFields(a.kids, b.kids, fields);
  const field = isArray ? identityField(a.kids, b.kids, rules) : null;
  const links = isArray ? linkItems(a.kids, b.kids, rules, field) : linkMembers(a.kids, b.kids);
  const stable = isArray ? stableLinks(links) : new Set(links.keys());
  const linked = new Map([...links].map(([i, j]) => [j, i]));

  // The first side sets the order. What only the second has goes before the next item both keep
  const before = new Map<number, Pair[]>();
  const waiting: Pair[] = [];
  b.kids.forEach((kid, j) => {
    const i = linked.get(j);
    if (i === undefined) waiting.push(lone(kid, "b", j));
    else if (stable.has(i) && waiting.length) before.set(i, waiting.splice(0));
  });
  const kids: Pair[] = [];
  a.kids.forEach((kid, i) => {
    kids.push(...(before.get(i) ?? []));
    const j = links.get(i);
    kids.push(
      j === undefined
        ? lone(kid, "a", i)
        : pairUp(
            kid,
            b.kids![j]!,
            i,
            j,
            isArray && !rules.ignoreOrder && !stable.has(i),
            rules,
            fields,
          ),
    );
  });
  kids.push(...waiting);
  if (isArray) {
    if (field !== null) for (const kid of kids) kid.tag = tagOf(kid.a ?? kid.b!, field);
  } else {
    for (const kid of kids) leaveOut(kid, rules);
    if (rules.sortKeys) {
      kids.sort((x, y) => byName.compare((x.a ?? x.b)!.key!, (y.a ?? y.b)!.key!));
    }
  }

  pair.kids = kids;
  pair.status = kids.some(isChange) ? "changed" : "same";
  return pair;
}

const isChange = (kid: Pair) => kid.moved || (kid.status !== "same" && kid.status !== "ignored");

function tagOf(item: Value, field: string) {
  const found = memberNamed(item, field);
  return found && !found.kids ? `${field}=${found.source}` : undefined;
}

/** What the rules say does not count among the members of an object */
function leaveOut(member: Pair, rules: Rules) {
  const { a, b } = member;
  if (rules.ignored.includes((a ?? b)!.key!)) {
    if (a && b && a.own === b.own) return;
    // Both sides are shown as written, so there is nothing to match inside
    member.status = "ignored";
    member.kids = null;
    member.typeChanged = false;
  } else if (rules.nullMissing && !(a && b) && (a ?? b)!.type === "null") {
    member.status = "same";
  }
}
