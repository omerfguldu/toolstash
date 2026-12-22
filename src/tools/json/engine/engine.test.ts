import assert from "node:assert/strict";
import { test } from "node:test";

import { readJson } from "../../../lib/json/tokens.ts";
import { parsePath } from "./jsonpath.ts";
import { createProcessor, type Options } from "./process.ts";
import { singular, typesText } from "./typescript.ts";

const base: Options = { view: "text", mode: "format", indent: "2", sorted: false, path: "" };

const run = (text: string, options: Partial<Options> = {}) =>
  createProcessor()(text, { ...base, ...options });

const output = (text: string, options: Partial<Options> = {}) => {
  const r = run(text, options);
  assert.equal(r.status, "ok");
  return r.status === "ok" ? r.output : assert.fail();
};

const error = (text: string) => {
  const r = run(text);
  return r.status === "error" ? r : assert.fail(`expected an error for ${text}`);
};

const types = (value: unknown) => {
  const doc = readJson(JSON.stringify(value));
  return doc.ok ? typesText(doc.toks, "  ") : assert.fail();
};

test("formats without rewriting numbers or escapes", () => {
  const source = '{"n":12345678901234567890,"f":1.50,"e":1e400,"u":"\\u00e9","empty":[],"o":{}}';
  assert.equal(
    output(source).text,
    '{\n  "n": 12345678901234567890,\n  "f": 1.50,\n  "e": 1e400,\n  "u": "\\u00e9",\n  "empty": [],\n  "o": {}\n}',
  );
  assert.equal(output(source, { mode: "minify" }).text, source);
});

test("sorts keys at every level", () => {
  const sorted = output('{"b":1,"a":{"d":2,"c":3}}', { mode: "minify", sorted: true });
  assert.equal(sorted.text, '{"a":{"c":3,"d":2},"b":1}');
});

test("counts keys and depth", () => {
  const r = run('{"a":{"b":[1]}}');
  assert.equal(r.status, "ok");
  if (r.status === "ok") assert.deepEqual([r.stats.keys, r.stats.depth], [2, 4]);
});

test("locates and explains errors", () => {
  const { error: trailing, repair } = error('{\n  "tags": ["a",],\n  "x": 1\n}');
  assert.deepEqual([trailing.code, trailing.line, trailing.column], ["eCommaBracket", 2, 16]);
  assert.equal(repair, '{\n  "tags": ["a"],\n  "x": 1\n}');
  assert.equal(error("{name: 1}").error.code, "eKey");
  assert.equal(error('{"a": True}').error.code, "eCase");
  assert.equal(error('{"a": 1').error.code, "eOpen");
  assert.equal(error("[1] [2]").error.code, "eExtra");
});

test("treats blank input as empty", () => {
  assert.equal(run("  \n ").status, "empty");
});

test("queries with JSONPath", () => {
  const source = '{"a":{"b":[10,20,30]},"users":[{"name":"x"},{"name":"y"}],"we ird":1}';
  const q = (path: string) => output(source, { path, mode: "minify" }).text;
  assert.equal(q("$.a.b[0]"), "10");
  assert.equal(q("$.a.b[-1]"), "30");
  assert.equal(q("$.a.b[1:]"), "[20,30]");
  assert.equal(q("$.users[*].name"), '["x","y"]');
  assert.equal(q("$..name"), '["x","y"]');
  assert.equal(q("$['we ird']"), "1");
  assert.equal(output(source, { path: "$.nope" }).noMatch, true);
});

test("rejects paths it cannot run", () => {
  for (const path of ["a.b", "$.", "$[", "$.users[?@.age]", "$.a[0,1]"]) {
    assert.equal(parsePath(path), null, path);
  }
});

test("generates types", () => {
  assert.equal(
    types({
      users: [
        { id: 1, name: "a" },
        { id: "2", nick: null },
      ],
    }),
    [
      "export interface Root {",
      "  users: User[];",
      "}",
      "",
      "export interface User {",
      "  id: number | string;",
      "  name?: string;",
      "  nick?: null;",
      "}",
      "",
    ].join("\n"),
  );
  assert.equal(types([1, "a"]), "export type Root = (number | string)[];\n");
  assert.equal(types({ "a-b": [] }), 'export interface Root {\n  "a-b": unknown[];\n}\n');
});

test("does not shadow built-in type names", () => {
  assert.match(types({ date: { y: 1 } }), /date: RootDate;/);
});

test("makes names singular", () => {
  assert.deepEqual(["users", "categories", "boxes", "status", "people"].map(singular), [
    "user",
    "category",
    "box",
    "status",
    "person",
  ]);
});

test("builds tree and table rows", () => {
  const tree = output('{"a":[1,2],"b":"x"}', { view: "tree" }).tree!;
  assert.deepEqual(
    tree.map((r) => [r.depth, r.name, r.kind, r.end]),
    [
      [0, null, "object", 5],
      [1, "a", "array", 4],
      [2, 0, "n", 3],
      [2, 1, "n", 4],
      [1, "b", "s", 5],
    ],
  );
  const table = output('[{"a":1},{"b":"x"}]', { view: "table" }).table!;
  assert.deepEqual(table.columns, ["a", "b"]);
  assert.deepEqual(
    table.rows.map((row) => row.map((c) => c.text)),
    [
      ["1", ""],
      ["", "x"],
    ],
  );
});
