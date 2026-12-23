import assert from "node:assert/strict";
import test from "node:test";

import { foldRows } from "./fold.ts";
import type { Rules } from "./match.ts";
import type { Operation } from "./patch.ts";
import { createComparer } from "./process.ts";
import { markdownReport, type ReportWords } from "./report.ts";
import { sortedCopy, writePatch } from "./sorted.ts";

const rules: Rules = {
  ignoreOrder: false,
  sortKeys: false,
  match: "auto",
  ignored: [],
  structureOnly: false,
  nullMissing: false,
};

function diff(a: unknown, b: unknown, changes: Partial<Rules> = {}) {
  const text = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v));
  const result = createComparer()(text(a), text(b), { ...rules, ...changes });
  assert.ok(result.diff, "both sides should be readable");
  return result.diff;
}

test("leaves ignored fields out but counts them", () => {
  const d = diff(
    { requestId: "a", n: 1, same: { updatedAt: 1 } },
    { requestId: "b", n: 1, same: { updatedAt: 1 } },
    { ignored: ["requestId", "updatedAt"] },
  );
  assert.equal(d.counts.ignored, 1);
  assert.equal(d.differences.length, 0);
  assert.deepEqual(d.ignoredNames, ["requestId"]);
  assert.deepEqual(d.patch, []);
  const row = d.rows.find((r) => r.left?.ignored)!;
  assert.equal(row.left!.mark, null);
  assert.equal(row.right!.note?.kind, "ignored");
});

test("an ignored field changes neither matching nor identity", () => {
  const a = [
    { id: 1, at: 10, name: "p" },
    { id: 2, at: 20, name: "q" },
  ];
  const b = [
    { id: 7, at: 30, name: "p" },
    { id: 8, at: 40, name: "q" },
  ];
  const d = diff(a, b, { ignored: ["id", "at"] });
  assert.equal(d.differences.length, 0);
  assert.equal(d.counts.ignored, 4);
});

test("a field on one side only can be ignored", () => {
  const d = diff({ a: 1 }, { a: 1, trace: "x" }, { ignored: ["trace"] });
  assert.equal(d.counts.added, 0);
  assert.equal(d.counts.ignored, 1);
});

test("says how many lines a fold hides for being ignored", () => {
  const items = Array.from({ length: 20 }, (_, i) => i);
  const d = diff({ at: 1, items, z: 0 }, { at: 2, items, z: 1 }, { ignored: ["at"] });
  const fold = foldRows(d.rows, true, new Set()).find((item) => item.type === "fold");
  assert.equal(fold!.type === "fold" && fold!.ignored, 1);
});

test("structure only compares keys and kinds", () => {
  const en = { title: "Home", menu: { open: "Open", close: "Close" }, tags: ["a", "b"] };
  const tr = { title: "Ana sayfa", menu: { open: "Aç" }, tags: ["c", "d"] };
  const d = diff(en, tr, { structureOnly: true });
  assert.deepEqual(
    d.changes.map((change) => [change.kind, change.where]),
    [["rem", "menu.close"]],
  );
  assert.equal(diff({ a: 1 }, { a: "1" }, { structureOnly: true }).counts.types, 1);
});

test("structure only still tells items apart by their id", () => {
  const a = [
    { id: 1, v: "x" },
    { id: 2, v: "y" },
  ];
  const d = diff(a, [a[1], a[0]], { structureOnly: true });
  assert.equal(d.counts.moved, 1);
  assert.equal(d.counts.changed, 0);
});

test("a null can count as missing", () => {
  const d = diff('{"a":null,"b":1,"c":null}', '{"b":1,"c":2,"d":null}', { nullMissing: true });
  assert.deepEqual(
    d.changes.map((change) => [change.kind, change.where]),
    [["chg", "c"]],
  );
  assert.deepEqual(d.patch, [{ op: "replace", path: "/c", value: "2" }]);
  assert.equal(
    diff('[{"id":1,"x":null}]', '[{"id":1}]', { nullMissing: true }).differences.length,
    0,
  );
  assert.equal(diff('{"a":null}', "{}").counts.removed, 1);
});

test("lists differences with paths that name array items", () => {
  const d = diff(
    { users: [{ id: 1, age: "34" }] },
    { users: [{ id: 1, age: 34 }, { id: 3 }], "a.b": 1 },
  );
  assert.deepEqual(
    d.changes.map((change) => [change.where, change.plain, change.typeChanged]),
    [
      ["users[id=1].age", "users[0].age", true],
      ["users[id=3]", "users[1]", false],
      ["['a.b']", "['a.b']", false],
    ],
  );
  assert.equal(d.changes[1]!.b!.text, '{"id":3}');
  assert.equal(d.changes[0]!.a!.masked, '"***"');
});

const words: ReportWords = {
  title: "Report",
  path: "Path",
  change: "Change",
  source: "Source",
  target: "Target",
  summary: ["1 changed"],
  noDifferences: "No differences",
  ignored: null,
  kind: (change) => change.kind,
};

test("writes a report that keeps its table, with values masked on request", () => {
  const d = diff({ users: [{ name: "a|b`c" }] }, { users: [{ name: "secret" }] });
  const open = markdownReport(d.changes, words, false);
  assert.match(open, /\| `users\[0\]\.name` \| chg \| `` "a\\\|b`c" `` \| `"secret"` \|/);
  const masked = markdownReport(d.changes, words, true);
  assert.doesNotMatch(masked, /secret|a\|b/);
  assert.match(masked, /"\*\*\*"/);
});

test("a long value is cut in the list, masked ones too", () => {
  const d = diff({ a: "x".repeat(500) }, { a: { list: Array.from({ length: 500 }, () => "y") } });
  assert.equal(d.changes[0]!.a!.text.length, 201);
  assert.ok(d.changes[0]!.b!.text.length <= 201);
  assert.doesNotMatch(d.changes[0]!.b!.masked, /y/);
});

test("sorts one side by keys, values and identity", () => {
  assert.equal(
    sortedCopy('{"b":[3,1.50,2],"a":[{"id":2},{"id":1}]}', "auto"),
    [
      "{",
      '  "a": [',
      "    {",
      '      "id": 1',
      "    },",
      "    {",
      '      "id": 2',
      "    }",
      "  ],",
      '  "b": [',
      "    1.50,",
      "    2,",
      "    3",
      "  ]",
      "}",
    ].join("\n"),
  );
  assert.equal(sortedCopy("[[2],[1]]", "auto"), "[\n  [\n    2\n  ],\n  [\n    1\n  ]\n]");
  assert.equal(sortedCopy("{", "auto"), null);
});

test("writes a patch with move for a moved item and keeps the spelling of numbers", () => {
  const d = diff('["x","y","z"]', '["z","x","y",1.50e1]');
  assert.deepEqual(d.patch, [
    { op: "move", from: "/2", path: "/0" },
    { op: "add", path: "/3", value: "1.50e1" },
  ]);
  assert.match(writePatch(d.patch), /"value": 1\.50e1/);
  assert.equal(writePatch([]), "[]");
});

/** Applies a patch the way RFC 6902 says */
function apply(document: unknown, operations: Operation[]) {
  const root = { "": structuredClone(document) } as Record<string, unknown>;
  const locate = (pointer: string) => {
    const keys = [
      "",
      ...pointer
        .split("/")
        .slice(1)
        .map((key) => key.replaceAll("~1", "/").replaceAll("~0", "~")),
    ];
    let node: any = root;
    for (const key of keys.slice(0, -1)) node = node[key];
    return { node, key: keys.at(-1)! };
  };
  const take = (pointer: string) => {
    const { node, key } = locate(pointer);
    assert.ok(key === "-" || key in node, `${pointer} should exist`);
    const value = node[key];
    if (Array.isArray(node)) node.splice(Number(key), 1);
    else delete node[key];
    return value;
  };
  const put = (pointer: string, value: unknown) => {
    const { node, key } = locate(pointer);
    if (!Array.isArray(node)) node[key] = value;
    else {
      const at = key === "-" ? node.length : Number(key);
      assert.ok(at <= node.length, `${pointer} is past the end`);
      node.splice(at, 0, value);
    }
  };

  for (const { op, path, from, value } of operations) {
    const parsed = value === undefined ? undefined : JSON.parse(value);
    if (op === "add") put(path, parsed);
    else if (op === "remove") take(path);
    else if (op === "move") put(path, take(from!));
    else {
      const { node, key } = locate(path);
      node[key] = parsed;
    }
  }
  return root[""];
}

/** A fixed sequence, so a failure can be run again */
function random(seed: number) {
  return () => {
    seed = (seed * 48_271) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
}

function build(next: () => number, depth: number): unknown {
  const pick = Math.floor(next() * (depth > 2 ? 4 : 7));
  if (pick === 0) return Math.floor(next() * 4);
  if (pick === 1) return ["a", "b", "c"][Math.floor(next() * 3)];
  if (pick === 2) return next() < 0.5;
  if (pick === 3) return null;
  const size = Math.floor(next() * 5);
  if (pick === 4) {
    return Object.fromEntries(
      Array.from({ length: size }, () => [
        ["a", "b", "c~d", "e/f", "at"][Math.floor(next() * 5)]!,
        build(next, depth + 1),
      ]),
    );
  }
  if (pick === 5) return Array.from({ length: size }, () => build(next, depth + 1));
  return Array.from({ length: size }, (_, id) => ({ id, v: build(next, depth + 1) }));
}

/** The same document with things shuffled, dropped, added and replaced */
function change(value: unknown, next: () => number, depth = 0): unknown {
  if (next() < 0.08) return build(next, depth);
  if (Array.isArray(value)) {
    const items = value.flatMap((item) => (next() < 0.15 ? [] : [change(item, next, depth + 1)]));
    if (next() < 0.3) items.splice(Math.floor(next() * (items.length + 1)), 0, build(next, depth));
    if (next() < 0.5) items.sort(() => next() - 0.5);
    return items;
  }
  if (value && typeof value === "object") {
    const members = Object.entries(value).flatMap(([key, item]) =>
      next() < 0.12 ? [] : [[key, change(item, next, depth + 1)] as const],
    );
    if (next() < 0.2) members.push(["new", build(next, depth + 1)]);
    return Object.fromEntries(members);
  }
  return value;
}

test("applying the patch leaves no difference, under every rule", () => {
  const variants: Partial<Rules>[] = [
    {},
    { ignoreOrder: true },
    { match: "none" },
    { ignored: ["at", "a"] },
    { structureOnly: true },
    { nullMissing: true },
    { nullMissing: true, ignored: ["b"], ignoreOrder: true },
  ];
  const next = random(20_261_223);
  for (let n = 0; n < 1500; n++) {
    const source = build(next, 0);
    const target = change(source, next);
    const chosen = variants[n % variants.length]!;
    // Stringified here, as a string at the root would otherwise be read as a document
    const written = JSON.stringify(target);
    const { patch } = diff(JSON.stringify(source), written, chosen);
    const patched = apply(source, patch);
    const left = diff(JSON.stringify(patched), written, chosen);
    const note = JSON.stringify({ n, chosen, source, target, patch });
    assert.equal(left.differences.length, 0, note);
    // With nothing left out, the patched document is the target itself
    if (!chosen.ignoreOrder && !chosen.ignored && !chosen.structureOnly && !chosen.nullMissing) {
      assert.deepEqual(patched, target, note);
    }
  }
});
