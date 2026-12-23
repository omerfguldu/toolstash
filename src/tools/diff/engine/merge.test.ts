import assert from "node:assert/strict";
import test from "node:test";

import type { Rules } from "./match.ts";
import { mergedText } from "./merge.ts";
import { createComparer } from "./process.ts";

const rules: Rules = {
  ignoreOrder: false,
  sortKeys: false,
  match: "auto",
  ignored: [],
  structureOnly: false,
  nullMissing: false,
  ignoreCase: false,
  ignoreSpace: false,
  tolerance: "",
};

const text = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

/** Compares two documents and hands back a way to merge them by difference */
function compare(source: unknown, target: unknown, changes: Partial<Rules> = {}) {
  const comparer = createComparer();
  const { diff } = comparer(text(source), text(target), { ...rules, ...changes });
  assert.ok(diff, "both sides should be readable");
  const all = diff.changes.map((_, i) => i);
  const merge = (take: number[]) => comparer.merge(diff.stamp, take)!;
  /** The differences at these places, by kind */
  const at = (where: string, kind?: string) =>
    diff.changes.findIndex((c) => c.where === where && (!kind || c.kind === kind));
  const merged = (take: number[]) => JSON.parse(mergedText(merge(take).lines)) as unknown;
  return { diff, all, merge, merged, at, comparer };
}

const SOURCE = {
  requestId: "a91f",
  users: [
    { id: 1, name: "Ayşe", age: "34", tags: ["a", "b"] },
    { id: 2, name: "Ali", age: 28 },
  ],
  meta: { total: 2, page: 1 },
};
const TARGET = {
  requestId: "c07b",
  users: [
    { id: 2, name: "Ali", age: 28 },
    { id: 1, name: "Ayşe Kaya", age: 34, active: true, tags: ["a", "b"] },
    { id: 3, name: "Can", age: 41 },
  ],
  meta: { total: 3 },
};

test("taking nothing gives the source back, taking everything gives the target", () => {
  const { all, merged } = compare(SOURCE, TARGET);
  assert.equal(JSON.stringify(merged([])), JSON.stringify(SOURCE));
  assert.deepEqual(merged(all), TARGET);
});

test("each difference can be taken on its own", () => {
  const { merged, at } = compare(SOURCE, TARGET);
  const only = (where: string, kind?: string) => merged([at(where, kind)]) as typeof SOURCE;
  assert.equal(only("users[id=1].name").users[0]!.name, "Ayşe Kaya");
  assert.equal(only("users[id=1].age").users[0]!.age, 34);
  assert.equal(only("users[id=1].active").users[0]!.name, "Ayşe");
  assert.ok("active" in only("users[id=1].active").users[0]!);
  assert.equal(only("users[id=3]").users.length, 3);
  assert.ok(!("page" in only("meta.page").meta));
  assert.deepEqual(
    only("users[id=2]", "mov").users.map((u) => u.id),
    [2, 1],
  );
});

test("keeps every value as written", () => {
  const source = '{"big":12345678901234567890,"rate":1.50,"e":2e3,"text":"\\u0041","n":1}';
  const target = '{"big":12345678901234567891,"rate":1.50,"e":2e3,"text":"\\u0041","n":1.00}';
  const { merge, all } = compare(source, target);
  const written = mergedText(merge(all).lines);
  assert.match(written, /12345678901234567891/);
  assert.match(written, /1\.50/);
  assert.match(written, /2e3/);
  assert.match(written, /\\u0041/);
  // 1 and 1.00 are one value, so the source keeps its spelling
  assert.match(written, /"n": 1\n/);
});

test("says where each difference is, and marks what was taken", () => {
  const { merge, at } = compare(SOURCE, TARGET);
  const name = at("users[id=1].name");
  const page = at("meta.page");
  const added = at("users[id=3]");
  const none = merge([]);
  assert.ok(none.lines.every((line) => !line.mark && !line.first && !line.gone));
  // A value not taken has a place to scroll to all the same
  assert.ok(none.places.every((line) => line >= 0 && line < none.lines.length));

  const some = merge([name, page, added]);
  const first = some.lines.filter((line) => line.first);
  assert.deepEqual(
    first.map((line) => line.diff),
    [name, added],
  );
  assert.equal(some.lines[some.places[name]!]!.mark, "chg");
  assert.equal(some.lines[some.places[added]!]!.mark, "add");
  assert.equal(some.lines[some.places[page]!]!.gone, 1);
  assert.equal(some.size, new TextEncoder().encode(mergedText(some.lines)).length);
  assert.equal(new Set(some.lines.map((line) => line.key)).size, some.lines.length);
});

test("a line that stays keeps its key from one choice to the next", () => {
  const { merge, all } = compare(SOURCE, TARGET);
  const keys = (take: number[]) =>
    new Map(merge(take).lines.map((line) => [line.key, line.toks.map((t) => t.x).join("")]));
  const before = keys([]);
  const after = keys(all);
  for (const [key, written] of before) {
    if (written.startsWith('"id"') && after.has(key)) {
      assert.equal(after.get(key)!, written);
    }
  }
});

test("brackets close up when everything inside was taken out", () => {
  const { merge, all, merged } = compare({ a: { b: 1 }, c: [] }, { a: {}, c: [2] });
  assert.equal(mergedText(merge(all).lines), '{\n  "a": {},\n  "c": [\n    2\n  ]\n}');
  assert.deepEqual(merged([]), { a: { b: 1 }, c: [] });
});

test("a moved item follows what precedes it in the target", () => {
  const item = (id: number) => ({ id });
  const { diff, merged, all } = compare([1, 2, 3, 4].map(item), [4, 1, 9, 3, 2].map(item));
  assert.deepEqual(merged(all), [4, 1, 9, 3, 2].map(item));
  assert.deepEqual(merged([]), [1, 2, 3, 4].map(item));
  // Only the moves, without the added item
  const moves = diff.changes.flatMap((c, i) => (c.kind === "mov" ? i : []));
  assert.deepEqual(merged(moves), [4, 1, 3, 2].map(item));
});

test("what the rules leave out stays as the source has it", () => {
  const { all, merged } = compare(
    { at: "x", name: "ada", n: 1, gone: null },
    { at: "y", name: "ADA", n: 2, extra: null },
    { ignored: ["at"], ignoreCase: true, nullMissing: true },
  );
  assert.deepEqual(merged(all), { at: "x", name: "ada", n: 2, gone: null });
});

test("nothing is merged for a comparison that is gone", () => {
  const { comparer, diff } = compare([1], [2]);
  comparer("[1]", "[3]", rules);
  assert.equal(comparer.merge(diff.stamp, []), null);
});

/** A repeatable stream of numbers in [0, 1) */
function random(seed: number) {
  let state = seed;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

type Next = () => number;

function build(next: Next, depth: number): unknown {
  const pick = next();
  if (depth > 3 || pick < 0.4) return [1, 2, "a", "b", true, null][Math.floor(next() * 6)];
  if (pick < 0.6) {
    const keys = ["a", "b", "c", "d"].filter(() => next() < 0.6);
    return Object.fromEntries(keys.map((key) => [key, build(next, depth + 1)]));
  }
  const length = Math.floor(next() * 5);
  if (next() < 0.5) {
    return Array.from({ length }, (_, i) => ({ id: i, value: build(next, depth + 2) }));
  }
  return Array.from({ length }, () => build(next, depth + 1));
}

function change(value: unknown, next: Next, depth = 0): unknown {
  if (next() < 0.12) return build(next, depth);
  if (Array.isArray(value)) {
    const items = value.map((item) => change(item, next, depth + 1));
    if (next() < 0.5) items.sort(() => next() - 0.5);
    if (next() < 0.3) items.splice(Math.floor(next() * items.length), 1);
    if (next() < 0.3) items.splice(Math.floor(next() * items.length), 0, build(next, depth + 1));
    return items;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value).filter(() => next() > 0.1);
    const out = Object.fromEntries(entries.map(([k, v]) => [k, change(v, next, depth + 1)]));
    if (next() < 0.2) out.z = build(next, depth + 1);
    return out;
  }
  return value;
}

test("merging holds up on random documents, under every rule", () => {
  const variants: Partial<Rules>[] = [
    {},
    { ignoreOrder: true },
    { sortKeys: true },
    { ignored: ["b"] },
    { nullMissing: true },
    { structureOnly: true },
    { match: "none" },
  ];
  for (let seed = 1; seed <= 300; seed++) {
    const next = random(seed);
    const from = build(next, 0);
    const [source, target] = [JSON.stringify(from), JSON.stringify(change(from, next))];
    for (const variant of variants) {
      const about = `seed ${seed} ${JSON.stringify(variant)}`;
      const used = { ...rules, ...variant };
      const { all, merged, merge } = compare(source, target, variant);

      // Taking nothing: the source, whatever the rules
      const untouched = compare(source, JSON.stringify(merged([]))).diff;
      assert.equal(untouched.differences.length, 0, `${about}: none`);

      // Taking everything: nothing left that the rules would call a difference
      const whole = createComparer()(JSON.stringify(merged(all)), target, used).diff!;
      assert.equal(whole.differences.length, 0, `${about}: all`);

      // Any mix is still a document, with one line per key
      const some = all.filter(() => next() < 0.5);
      const mixed = merge(some);
      assert.doesNotThrow(() => JSON.parse(mergedText(mixed.lines)), `${about}: some`);
      assert.equal(new Set(mixed.lines.map((l) => l.key)).size, mixed.lines.length, about);
      assert.equal(mixed.places.length, all.length, about);
    }
  }
});
