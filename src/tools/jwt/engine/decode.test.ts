import assert from "node:assert/strict";
import { test } from "node:test";

import { encodeBase64 } from "../../../lib/base64.ts";
import { cleanToken, decodeJwt, relativeTime, statusOf } from "./decode.ts";

const part = (json: string) => encodeBase64(new TextEncoder().encode(json), true);
const token = (payload: string, header = '{"alg":"HS256","typ":"JWT"}') =>
  `${part(header)}.${part(payload)}.sig`;

test("reads header and payload without rewriting numbers", () => {
  const decoded = decodeJwt(token('{"id":12345678901234567890,"name":"Ayşe","exp":2000000000}'));
  assert.ok(decoded.ok);
  assert.equal(decoded.algorithm, "HS256");
  assert.match(decoded.text, /"id": 12345678901234567890,/);
  assert.match(decoded.text, /"name": "Ayşe"/);
  assert.match(decoded.payload, /^\{\n {2}"id"/);
  assert.deepEqual(decoded.times, [{ claim: "exp", at: 2_000_000_000_000 }]);
});

test("accepts what people paste", () => {
  assert.equal(cleanToken('Authorization: Bearer "aaa.bbb.ccc",'), "aaa.bbb.ccc");
  assert.equal(cleanToken("aaa.\n  bbb.\nccc\n"), "aaa.bbb.ccc");
});

test("says why a token cannot be read", () => {
  const error = (input: string) => {
    const decoded = decodeJwt(input);
    return decoded.ok ? null : decoded.error;
  };
  assert.equal(error("abc"), "parts");
  assert.equal(error("a.b.c.d.e"), "encrypted");
  assert.equal(error("!!!.e30.sig"), "header");
  assert.equal(error(`${part("{}")}.${part("[1]")}.`), "payload");
  assert.equal(error(`${part("{}")}.${part("{broken")}.`), "payload");
});

test("tells whether the token is usable now", () => {
  const now = 1_000_000;
  assert.equal(statusOf([{ claim: "exp", at: now - 1 }], now), "expired");
  assert.equal(statusOf([{ claim: "nbf", at: now + 1 }], now), "notYet");
  assert.equal(statusOf([{ claim: "exp", at: now + 1 }], now), "active");
  assert.equal(statusOf([{ claim: "iat", at: now }], now), "noExpiry");
});

test("describes times in either language", () => {
  const day = 86_400_000;
  assert.equal(relativeTime("en", 3 * day, 0), "in 3 days");
  assert.equal(relativeTime("tr", 0, 2 * 3_600_000), "2 saat önce");
});
