import assert from "node:assert/strict";
import { test } from "node:test";

import { convert, type Options } from "./convert.ts";

const run = (text: string, options: Partial<Options> = {}) =>
  convert(text, {
    codec: "base64",
    direction: "encode",
    urlSafe: false,
    wholeUrl: false,
    ...options,
  });
const text = (value: string, options: Partial<Options> = {}) => {
  const result = run(value, options);
  assert.ok(result.ok);
  return result.text;
};

test("encodes text as UTF-8, also in the URL-safe alphabet", () => {
  assert.equal(text("Merhaba dünya"), "TWVyaGFiYSBkw7xueWE=");
  assert.equal(text("~~~?"), "fn5+Pw==");
  assert.equal(text("~~~?", { urlSafe: true }), "fn5-Pw");
});

test("decodes either alphabet, without padding and across lines", () => {
  const decode = { direction: "decode" } as const;
  assert.equal(text("TWVyaGFi\nYSBkw7xueWE", decode), "Merhaba dünya");
  assert.equal(text("fn5-Pw", decode), "~~~?");
  assert.equal(text("8J+Ygg==", decode), "😂");
});

test("survives a large input", () => {
  const long = "a".repeat(200_000);
  assert.equal(text(text(long), { direction: "decode" }), long);
});

test("says what is wrong with Base64 and where", () => {
  const decode = { direction: "decode" } as const;
  assert.deepEqual(run("abc*", decode), { ok: false, error: "alphabet", at: 3 });
  assert.deepEqual(run("ab=c", decode), { ok: false, error: "alphabet", at: 2 });
  assert.deepEqual(run("abcde", decode), { ok: false, error: "length", at: null });
  assert.deepEqual(run("/w==", decode), { ok: false, error: "notText", at: null });
});

test("encodes URL parts, or a whole address", () => {
  const url = { codec: "url" } as const;
  assert.equal(text("a b&c=ç", url), "a%20b%26c%3D%C3%A7");
  assert.equal(
    text("https://x.dev/a b?q=1&r=2", { ...url, wholeUrl: true }),
    "https://x.dev/a%20b?q=1&r=2",
  );
});

test("points at a broken escape", () => {
  const decode = { codec: "url", direction: "decode" } as const;
  assert.equal(text("a%20b%C3%A7", decode), "a bç");
  assert.deepEqual(run("ok%20no%zz", decode), { ok: false, error: "percent", at: 7 });
  assert.deepEqual(run("x%C3", decode), { ok: false, error: "percent", at: 1 });
});
