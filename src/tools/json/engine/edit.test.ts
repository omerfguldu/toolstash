import assert from "node:assert/strict";
import { test } from "node:test";

import { readJson } from "../../../lib/json/tokens.ts";
import { buildTree } from "../../../lib/json/tree.ts";
import { applyEdit, formatDocument, jsonPath, pathsOf, valueAt, type Edit } from "./edit.ts";
import { parsePath } from "./jsonpath.ts";
import { treeRows } from "./views.ts";

const key = (name: string, nth = 0) => ({ key: name, nth });
/** Applies an edit and returns the result without layout, so cases stay short */
const edit = (text: string, change: Edit) => {
  const result = applyEdit(text, change, "");
  return result && result.text.replaceAll("\n", "").replaceAll('": ', '":');
};

test("formats the input without rewriting values", () => {
  assert.equal(
    formatDocument('{"b":1.50,"a":1e400}', "  ", false),
    '{\n  "b": 1.50,\n  "a": 1e400\n}',
  );
  assert.equal(formatDocument('{"b":1,"a":2}', "", true), '{\n"a": 2,\n"b": 1\n}');
  assert.equal(formatDocument("{broken", "  ", false), null);
});

test("sets a value, reading it as JSON when it is JSON", () => {
  const doc = '{"a":1,"big":12345678901234567890}';
  const set = (source: string) => edit(doc, { type: "set", path: [key("a")], source });
  assert.equal(set("true"), '{"a":true,"big":12345678901234567890}');
  assert.equal(set('"42"'), '{"a":"42","big":12345678901234567890}');
  assert.equal(set("hello there"), '{"a":"hello there","big":12345678901234567890}');
  assert.equal(set('{"x":[]}'), '{"a":{"x":[]},"big":12345678901234567890}');
  assert.equal(set("1"), null);
});

test("renames, deletes and duplicates, keeping commas right", () => {
  const doc = '{"a":1,"b":[10,20],"c":3}';
  const b0 = [key("b"), 0];
  assert.equal(
    edit(doc, { type: "rename", path: [key("a")], name: "z" }),
    '{"z":1,"b":[10,20],"c":3}',
  );
  assert.equal(edit(doc, { type: "delete", path: [key("a")] }), '{"b":[10,20],"c":3}');
  assert.equal(edit(doc, { type: "delete", path: [key("c")] }), '{"a":1,"b":[10,20]}');
  assert.equal(edit(doc, { type: "delete", path: b0 }), '{"a":1,"b":[20],"c":3}');
  assert.equal(edit('{"only":1}', { type: "delete", path: [key("only")] }), "{}");
  assert.equal(edit(doc, { type: "duplicate", path: b0 }), '{"a":1,"b":[10,10,20],"c":3}');
  assert.equal(
    edit('{"a":1,"a_copy":2}', { type: "duplicate", path: [key("a")] }),
    '{"a":1,"a_copy2":1,"a_copy":2}',
  );
});

test("adds to objects and arrays, empty or not", () => {
  const add = (doc: string, path: Parameters<typeof jsonPath>[0]) =>
    applyEdit(doc, { type: "add", path, name: "key", source: "null" }, "")!;
  assert.deepEqual(add('{"key":1}', []).added, [key("key2")]);
  assert.equal(edit("[]", { type: "add", path: [], name: "", source: "null" }), "[null]");
  assert.equal(edit("{}", { type: "add", path: [], name: "key", source: "5" }), '{"key":5}');
  assert.equal(edit('{"a":1}', { type: "add", path: [key("a")], name: "x", source: "1" }), null);
});

test("finds repeated keys by their order", () => {
  const doc = '{"a":1,"a":2}';
  assert.equal(edit(doc, { type: "set", path: [key("a", 1)], source: "3" }), '{"a":1,"a":3}');
});

test("masks values and keeps the structure", () => {
  const doc = '{"user":{"name":"Ada","age":36,"ok":true,"no":null}}';
  assert.equal(
    edit(doc, { type: "mask", path: [key("user")] }),
    '{"user":{"name":"***","age":0,"ok":true,"no":null}}',
  );
  const list = '[{"id":1,"pin":"x"},{"id":2,"pin":"y"}]';
  assert.equal(
    edit(list, { type: "maskKey", key: "pin" }),
    '[{"id":1,"pin":"***"},{"id":2,"pin":"***"}]',
  );
  assert.equal(edit(list, { type: "deleteKey", key: "pin" }), '[{"id":1},{"id":2}]');
  assert.equal(edit('{"p":1,"k":2,"k":3}', { type: "deleteKey", key: "k" }), '{"p":1}');
});

test("finds sensitive values by name and by shape", () => {
  const doc =
    '{"name":"Ada","Password":"p","access_token":"t","maxTokens":5,"contact":"a@b.dev","jwt":"eyJh.eyJz.sig","card":{"cardNumber":4111},"compass":"N"}';
  assert.equal(
    edit(doc, { type: "maskSensitive" }),
    '{"name":"Ada","Password":"***","access_token":"***","maxTokens":5,"contact":"***","jwt":"***","card":{"cardNumber":0},"compass":"N"}',
  );
  assert.equal(edit('{"name":"Ada"}', { type: "maskSensitive" }), null);
});

test("turns tree rows into paths the query bar understands", () => {
  const doc = readJson('{"a b":[{"x":1}],"d":1,"d":2}');
  assert.ok(doc.ok);
  const paths = pathsOf(treeRows(doc.toks, buildTree(doc.toks)));
  assert.deepEqual(paths.map(jsonPath), [
    "$",
    "$['a b']",
    "$['a b'][0]",
    "$['a b'][0].x",
    "$.d",
    "$.d",
  ]);
  assert.deepEqual(paths.at(-1), [key("d", 1)]);
  for (const path of paths) assert.ok(parsePath(jsonPath(path)));
  assert.equal(valueAt('{"a":{"b":[1]}}', [key("a")], ""), '{\n"b": [\n1\n]\n}');
});
