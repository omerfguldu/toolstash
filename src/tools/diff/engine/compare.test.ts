import assert from "node:assert/strict";
import test from "node:test";

import { joinTokens } from "../../../lib/json/format.ts";
import { jsonPath } from "../../../lib/json/path.ts";
import { foldRows } from "./fold.ts";
import type { Rules } from "./match.ts";
import { createComparer } from "./process.ts";
import { changedRange, type Cell, type Counts } from "./rows.ts";
import { canonicalNumber } from "./values.ts";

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

function diff(a: unknown, b: unknown, changes: Partial<Rules> = {}) {
  const text = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v));
  const result = createComparer()(text(a), text(b), { ...rules, ...changes });
  assert.ok(result.diff, "both sides should be readable");
  return result.diff;
}

const counts = (given: Partial<Counts>): Counts => ({
  added: 0,
  removed: 0,
  changed: 0,
  moved: 0,
  types: 0,
  ignored: 0,
  ...given,
});

const line = (cell: Cell | null) =>
  cell ? `${cell.mark ?? ""}|${"  ".repeat(cell.depth)}${joinTokens(cell.toks)}` : null;
const columns = (d: ReturnType<typeof diff>, side: "left" | "right") =>
  d.rows.map((row) => line(row[side]));
const paths = (d: ReturnType<typeof diff>) =>
  d.differences.map((row) => jsonPath(d.entries[d.rows[row]!.entry]!.path));

test("counts the differences of the design sample", () => {
  const before = {
    users: [
      { id: 1, name: "Ayşe", role: "admin", age: "34", tags: ["a", "b"] },
      { id: 2, name: "Ali", role: "editor", age: 28 },
    ],
    meta: { total: 2, page: 1 },
  };
  const after = {
    users: [
      { id: 2, name: "Ali", role: "editor", age: 28 },
      {
        id: 1,
        name: "Ayşe Kaya",
        role: "admin",
        age: 34,
        active: true,
        tags: ["a", "b"],
      },
      { id: 3, name: "Can", role: "viewer", age: 41 },
    ],
    meta: { total: 3 },
  };
  const d = diff(before, after);
  assert.deepEqual(d.counts, counts({ added: 2, removed: 1, changed: 3, moved: 1, types: 1 }));
  assert.deepEqual(paths(d), [
    "$.users[0].name",
    "$.users[0].age",
    "$.users[0].active",
    "$.users[1]",
    "$.users[2]",
    "$.meta.total",
    "$.meta.page",
  ]);
  // Matched items share a row, in the order of the first side
  const names = d.rows
    .filter((row) => line(row.left)?.includes('"name"') || line(row.right)?.includes('"name"'))
    .map((row) => [line(row.left)?.trim(), line(row.right)?.trim()]);
  assert.deepEqual(names, [
    ['chg|      "name": "Ayşe",', 'chg|      "name": "Ayşe Kaya",'],
    ['mov|      "name": "Ali",', 'mov|      "name": "Ali",'],
    [undefined, 'add|      "name": "Can",'],
  ]);
});

test("ignores key order, layout and spelling", () => {
  const d = diff(
    '{"a":1.0,"b":"A","c":1e2,"d":-0}',
    '{\n "d": 0, "c": 100, "b": "\\u0041", "a": 1 }',
  );
  assert.deepEqual(d.counts, counts({}));
  // Each side keeps its own spelling
  assert.equal(line(d.rows[1]!.left), '|  "a": 1.0,');
  assert.equal(line(d.rows[1]!.right), '|  "a": 1,');
});

test("compares long numbers exactly", () => {
  assert.equal(diff("[9007199254740993]", "[9007199254740992]").counts.changed, 1);
  assert.equal(canonicalNumber("12.50e1"), canonicalNumber("125"));
  assert.notEqual(canonicalNumber("1e400"), canonicalNumber("1e401"));
  assert.notEqual(canonicalNumber("-1"), canonicalNumber("1"));
});

test("names a changed type", () => {
  const d = diff('{"a":"5","b":{"c":1}}', '{"a":5,"b":null}');
  assert.deepEqual(d.counts, counts({ changed: 2, types: 2 }));
  assert.deepEqual(columns(d, "left"), [
    "|{",
    'chg|  "a": "5",',
    'chg|  "b": {',
    'chg|    "c": 1',
    "chg|  }",
    "|}",
  ]);
  assert.deepEqual(columns(d, "right"), [
    "|{",
    'chg|  "a": 5,',
    'chg|  "b": null',
    null,
    null,
    "|}",
  ]);
});

test("an item added at the start does not change the rest", () => {
  const d = diff(["b", "c", "d"], ["a", "b", "c", "d"]);
  assert.deepEqual(d.counts, counts({ added: 1 }));
  assert.equal(line(d.rows[1]!.left), null);
  assert.equal(line(d.rows[1]!.right), 'add|  "a",');
});

test("a replaced item at the same place is one change", () => {
  assert.deepEqual(diff([1, 2, 3], [1, 9, 3]).counts, counts({ changed: 1 }));
  assert.deepEqual(diff([1, 2], [2, 3]).counts, counts({ added: 1, removed: 1 }));
});

test("marks the item that moved, unless order is ignored", () => {
  const d = diff(["x", "y", "z"], ["z", "x", "y"]);
  assert.deepEqual(d.counts, counts({ moved: 1 }));
  assert.deepEqual(paths(d), ["$[2]"]);
  assert.deepEqual(
    diff(["x", "y", "z"], ["z", "x", "y"], { ignoreOrder: true }).counts,
    counts({}),
  );
  assert.deepEqual(
    diff({ a: [[1, 2]] }, { a: [[2, 1]] }, { ignoreOrder: true }).counts,
    counts({}),
  );
  assert.deepEqual(diff([1, 1, 2], [1, 2], { ignoreOrder: true }).counts, counts({ removed: 1 }));
});

test("without an identity field, finds a moved and changed object by its content", () => {
  const a = [
    { n: "p", size: 1, colour: "red" },
    { n: "q", size: 2, colour: "blue" },
    { n: "r", size: 3, colour: "tan" },
  ];
  const b = [a[2]!, a[0]!, { n: "q", size: 9, colour: "blue" }];
  const d = diff(a, b, { match: "none" });
  assert.equal(d.counts.added + d.counts.removed, 0);
  assert.equal(d.counts.changed, 1);
});

test("matches by a chosen field", () => {
  const a = [
    { sku: "a", n: 1 },
    { sku: "b", n: 2 },
  ];
  const b = [
    { sku: "b", n: 2 },
    { sku: "a", n: 5 },
  ];
  const d = diff(a, b, { match: "sku" });
  assert.deepEqual(d.counts, counts({ changed: 1, moved: 1 }));
  assert.deepEqual(d.fields, ["sku", "n"]);
});

test("different identities are not one item", () => {
  assert.deepEqual(
    diff([{ id: 1, v: "x" }], [{ id: 2, v: "x" }]).counts,
    counts({ added: 1, removed: 1 }),
  );
});

test("sorts keys on request and keeps commas right", () => {
  const d = diff('{"b":1,"a":2}', '{"a":2,"c":3}', { sortKeys: true });
  assert.deepEqual(columns(d, "left"), ["|{", '|  "a": 2,', 'rem|  "b": 1', null, "|}"]);
  assert.deepEqual(columns(d, "right"), ["|{", '|  "a": 2,', null, 'add|  "c": 3', "|}"]);
});

test("keeps repeated keys apart", () => {
  assert.deepEqual(diff('{"a":1,"a":2}', '{"a":1,"a":3}').counts, counts({ changed: 1 }));
});

test("finds the characters that changed", () => {
  assert.deepEqual(changedRange('"Ayşe"', '"Ayşe Kaya"'), {
    a: { from: 5, to: 5 },
    b: { from: 5, to: 10 },
  });
  assert.equal(changedRange('"abc"', '"xyz"'), null);
  const emoji = changedRange('"a 😀 b"', '"a 😂 b"')!;
  assert.equal('"a 😂 b"'.slice(emoji.b.from, emoji.b.to), "😂");
});

test("folds long runs without a difference", () => {
  const a = Array.from({ length: 30 }, (_, i) => i);
  const b = a.map((n) => (n === 15 ? 99 : n));
  const { rows } = diff(a, b);
  const items = foldRows(rows, true, new Set());
  assert.deepEqual(
    items.filter((item) => item.type === "fold").map((item) => [item.from, item.count]),
    [
      [0, 13],
      [20, 12],
    ],
  );
  assert.equal(foldRows(rows, true, new Set([0])).length, items.length + 12);
  assert.equal(foldRows(rows, false, new Set()).length, rows.length);
});

test("reports the side that cannot be read", () => {
  const result = createComparer()('{"a":1,}', "", rules);
  assert.equal(result.source.status, "error");
  assert.equal(result.target.status, "empty");
  assert.equal(result.diff, null);
});
