import assert from "node:assert/strict";
import { test } from "node:test";

import { score } from "./search.ts";

test("finds Turkish commands typed without Turkish letters", () => {
  assert.ok(score(["Anahtarları A'dan Z'ye sırala"], "siralama") > 0);
  assert.ok(score(["Türkçe"], "turkce") > 0);
  assert.ok(score(["İndir", "Download"], "indir") > 0);
});

test("ranks whole words above partial ones and drops misses", () => {
  assert.ok(score(["Sort keys"], "sort") > score(["Resort area"], "sort"));
  assert.equal(score(["Sort keys"], "zzz"), 0);
});

test("does not treat a longer word as a match for a shorter one", () => {
  assert.equal(score(["JSON"], "jsonpath"), 0);
});
