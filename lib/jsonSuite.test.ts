import * as yaml from "js-yaml";
import { describe, expect, it } from "vitest";
import {
  SAMPLE_JSON,
  SYN,
  defaultTx,
  errInfo,
  findTable,
  byteLength,
  fmtBytes,
  genGo,
  genTS,
  genZod,
  analyzeRepair,
  jsonPath,
  jsonSchemaText,
  pipeOf,
  relTime,
  runPipe,
  statsOf,
  toCsv,
  toYaml,
  tokJson,
  txOff,
  type TxState,
} from "./jsonSuite";

const sample = JSON.parse(SAMPLE_JSON);
const off: TxState = txOff(defaultTx());

describe("tokJson", () => {
  it("colors keys, strings, numbers, booleans and null", () => {
    const toks = tokJson('  "a": "x", "n": 1, "b": true, "z": null');
    const byText = Object.fromEntries(toks.map((t) => [t.t, t.c]));
    expect(byText['"a"']).toBe(SYN.key);
    expect(byText['"x"']).toBe(SYN.str);
    expect(byText["1"]).toBe(SYN.num);
    expect(byText.true).toBe(SYN.bool);
    expect(byText.null).toBe(SYN.nul);
  });

  it("marks bare identifiers that are not keys as bad", () => {
    expect(tokJson("  foo").find((t) => t.t === "foo")?.c).toBe(SYN.bad);
    expect(tokJson("  foo: 1").find((t) => t.t === "foo")?.c).toBe(SYN.key);
  });
});

describe("errInfo / issues / repair", () => {
  const broken = "{\n  name: 'Toolstash',\n  \"tools\": ['a',],\n}";

  it("maps a JSON.parse error to line, column and a Turkish reason", () => {
    let msg = "";
    try {
      JSON.parse(broken);
    } catch (e) {
      msg = (e as Error).message;
    }
    const info = errInfo(msg, broken);
    expect(info.line).toBe(2);
    expect(info.reason).toBe("Anahtarlar çift tırnak içinde olmalı");
  });

  it("counts repairable issues by category, in the order the card lists them", () => {
    expect(analyzeRepair(broken)?.issues).toEqual([
      { n: 2, label: "tek tırnaklı metin → çift tırnak" },
      { n: 1, label: "tırnaksız anahtar → tırnak içine" },
      { n: 2, label: "sondaki fazla virgül → silinecek" },
    ]);
  });

  it("repairs quotes, unquoted keys and trailing commas", () => {
    const r = analyzeRepair(broken);
    expect(r).not.toBeNull();
    expect(JSON.parse(r!.text)).toEqual({ name: "Toolstash", tools: ["a"] });
    expect(r!.label).toMatch(/^5 sorun onarıldı: /);
  });

  it("leaves apostrophes inside double-quoted strings alone", () => {
    const r = analyzeRepair(`{"msg": "don't", b: 'x'}`);
    expect(r && JSON.parse(r.text)).toEqual({ msg: "don't", b: "x" });
    expect(r?.issues).toEqual([
      { n: 1, label: "tek tırnaklı metin → çift tırnak" },
      { n: 1, label: "tırnaksız anahtar → tırnak içine" },
    ]);
  });

  it("escapes double quotes and unescapes backslash-apostrophe inside single-quoted strings", () => {
    const r = analyzeRepair(String.raw`{'a': 'say "hi" it\'s'}`);
    expect(r && JSON.parse(r.text)).toEqual({ a: `say "hi" it's` });
  });

  it("does not mistake text inside strings for keys, comments or commas", () => {
    const r = analyzeRepair(`{"url": "http://x.y/a,b: c", "t": "// not a comment", k: 1,}`);
    expect(r && JSON.parse(r.text)).toEqual({ url: "http://x.y/a,b: c", t: "// not a comment", k: 1 });
    expect(r?.issues.map((i) => i.n)).toEqual([1, 1]);
  });

  it("removes line and block comments, and reports them", () => {
    const r = analyzeRepair('{\n  "a": 1, // yorum\n  /* blok */ "b": 2\n}');
    expect(r && JSON.parse(r.text)).toEqual({ a: 1, b: 2 });
    expect(r?.issues).toEqual([{ n: 2, label: "yorum → silinecek" }]);
  });

  it("converts Python/JS literals but only outside strings", () => {
    const r = analyzeRepair('{"a": None, "b": True, "c": False, "d": undefined, "s": "None"}');
    expect(r && JSON.parse(r.text)).toEqual({ a: null, b: true, c: false, d: null, s: "None" });
  });

  it("closes missing brackets and an unterminated string, dropping a dangling comma", () => {
    expect(analyzeRepair('{"a": [1, 2,')?.text).toBe(JSON.stringify({ a: [1, 2] }, null, 2));
    const r = analyzeRepair('{"a": "abc');
    expect(r && JSON.parse(r.text)).toEqual({ a: "abc" });
    expect(r?.issues).toEqual([{ n: 2, label: "eksik kapanış → tamamlanacak" }]);
  });

  it("returns null when it cannot produce valid JSON, so the card and the button agree", () => {
    expect(analyzeRepair("{ a: }")).toBeNull();
    expect(analyzeRepair("not json at all")).toBeNull();
    expect(analyzeRepair('{"a": 1 "b": 2}')).toBeNull();
    expect(analyzeRepair('{"a": 1}')).toBeNull();
  });
});

describe("pipeline", () => {
  it("applies actions in a fixed order regardless of toggle order", () => {
    expect(pipeOf({ ...off, sort: "az", query: true, mask: true }).map((p) => p.id)).toEqual([
      "query",
      "mask",
      "sort",
    ]);
  });

  it("runs the default demo pipeline on the sample: sort, strip empty, mask", () => {
    const { value, steps } = runPipe(sample, defaultTx());
    const v = value as Record<string, any>;
    const keys = Object.keys(v);
    expect(keys).toEqual(Object.keys(v).sort((a, b) => a.localeCompare(b, "tr")));
    expect(v.maintainer.email).toBe("***");
    expect(v.maintainer.apiToken).toBe("***");
    expect("sponsor" in v.maintainer).toBe(false);
    expect("notes" in v.releases[1]).toBe(false);
    expect(steps.find((s) => s.id === "empty")?.effect).toBe("−2 alan");
    expect(steps.find((s) => s.id === "mask")?.effect).toBe("2 alan");
  });

  describe("mask", () => {
    const mask = (v: unknown, terms = "token, password, secret, email") =>
      runPipe(v, { ...off, mask: true, maskP: terms });

    it("hides whole objects and arrays under a matching key instead of leaking what is nested", () => {
      const { value, steps } = mask({
        apiToken: ["abc", "def"],
        password: { hash: "x", salt: "y" },
        users: [{ email: "a@b.c", name: "Ayşe" }],
      });
      expect(value).toEqual({
        apiToken: "***",
        password: "***",
        users: [{ email: "***", name: "Ayşe" }],
      });
      expect(JSON.stringify(value)).not.toMatch(/abc|def|"x"|"y"|a@b\.c/);
      expect(steps[0].effect).toBe("3 alan");
    });

    it("leaves booleans and null alone: there is nothing to hide and the type stays meaningful", () => {
      const { value, steps } = mask({ emailVerified: true, tokenExpired: null, token: "t" });
      expect(value).toEqual({ emailVerified: true, tokenExpired: null, token: "***" });
      expect(steps[0].effect).toBe("1 alan");
    });

    it("matches case-insensitively and inside longer names, e.g. accessToken or API_SECRET", () => {
      const { value } = mask({ accessToken: "a", API_SECRET: "b", name: "c" });
      expect(value).toEqual({ accessToken: "***", API_SECRET: "***", name: "c" });
    });

    it("masks numbers (PINs) and reports a missing parameter or no match", () => {
      expect(mask({ pinToken: 1234 }).value).toEqual({ pinToken: "***" });
      expect(mask({ a: 1 }, "  ,  ").steps[0].error).toBe("anahtar girin");
      expect(mask({ a: 1 }, "zzz").steps[0].effect).toBe("eşleşme yok");
    });

    it("does not touch the input value", () => {
      const src = { password: { hash: "x" } };
      mask(src);
      expect(src).toEqual({ password: { hash: "x" } });
    });
  });

  it("reports query errors per step without breaking the rest", () => {
    const bad = runPipe(sample, { ...off, query: true, queryP: "releases" });
    expect(bad.steps[0]).toEqual({ id: "query", error: "geçersiz yol" });
    const none = runPipe(sample, { ...off, query: true, queryP: "$.nope" });
    expect(none.steps[0].error).toBe("eşleşme yok");
  });

  it("flattens and unflattens round-trip, restoring arrays", () => {
    const flat = runPipe({ a: { b: 1, c: [2, 3] } }, { ...off, flat: "flatten" }).value;
    expect(flat).toEqual({ "a.b": 1, "a.c.0": 2, "a.c.1": 3 });
    const back = runPipe(flat, { ...off, flat: "unflatten" }).value;
    expect(back).toEqual({ a: { b: 1, c: [2, 3] } });
  });
});

describe("jsonPath", () => {
  it("supports child, wildcard, index, recursive and bracket segments", () => {
    expect(jsonPath(sample, "$.releases[*].tag")).toEqual({ value: ["v2.1.0", "v2.0.0"], count: 2 });
    expect(jsonPath(sample, "$.releases[1].tag")).toEqual({ value: "v2.0.0", count: 1 });
    expect(jsonPath(sample, "$..login")).toEqual({ value: ["toolstash"], count: 1 });
    expect(jsonPath(sample, '$["license"]')).toEqual({ value: "MIT", count: 1 });
    expect(jsonPath(sample, "$.missing")).toBeNull();
    expect(() => jsonPath(sample, "$.a b")).toThrow();
  });
});

describe("table, csv, yaml", () => {
  it("finds the first array of objects breadth-first", () => {
    const t = findTable(sample);
    expect(t?.path).toBe("$.releases");
    expect(t?.rows).toHaveLength(2);
  });

  it("escapes CSV cells and fills missing columns", () => {
    const csv = toCsv({ rows: [{ a: 'x,"y"', b: 1 }, { a: null }] }, ["a", "b"]);
    expect(csv).toBe('a,b\n"x,""y""",1\n,');
  });

  it("emits block YAML and quotes ambiguous scalars", () => {
    expect(toYaml({ name: "Toolstash", v: "2.1.0", ok: true, list: [1, { k: "a" }], empty: [] })).toBe(
      'name: Toolstash\nv: "2.1.0"\nok: true\nlist:\n  - 1\n  - k: a\nempty: []',
    );
  });
});

describe("code generators", () => {
  it("generates TS interfaces with singularised array item names", () => {
    const ts = genTS({ releases: [{ tag: "v1" }] }, "Root", "interface", true);
    expect(ts).toBe("export interface Root {\n  releases: Release[];\n}\n\nexport interface Release {\n  tag: string;\n}");
  });

  it("generates Zod schemas with an inferred type", () => {
    const z = genZod({ n: 1, f: 1.5 }, "Root", false);
    expect(z).toContain("const RootSchema = z.object({\n  n: z.number().int(),\n  f: z.number(),\n});");
    expect(z).toContain("type Root = z.infer<typeof RootSchema>;");
  });

  it("generates aligned Go structs with json tags", () => {
    expect(genGo({ id: 1, name: "a" }, "Root")).toBe(
      'package main\n\ntype Root struct {\n  Id   int    `json:"id"`\n  Name string `json:"name"`\n}',
    );
  });

  it("derives a draft-07 JSON Schema", () => {
    const s = JSON.parse(jsonSchemaText({ a: 1, b: [true] }, "Root"));
    expect(s).toEqual({
      $schema: "http://json-schema.org/draft-07/schema#",
      title: "Root",
      type: "object",
      properties: { a: { type: "integer" }, b: { type: "array", items: { type: "boolean" } } },
      required: ["a", "b"],
    });
  });
});

describe("stats & formatting", () => {
  it("counts types, keys, depth and array items", () => {
    const s = statsOf({ a: [1, "x", null], b: { c: false } });
    expect(s.c).toEqual({ string: 1, number: 1, boolean: 1, null: 1, object: 2, array: 1 });
    expect(s.keys).toBe(3);
    expect(s.maxD).toBe(2);
    expect(s.items).toBe(3);
  });

  it("formats bytes and relative times like the design", () => {
    expect(fmtBytes(512)).toBe("512 B");
    expect(fmtBytes(2048)).toBe("2.00 KB");
    expect(fmtBytes(20480)).toBe("20.0 KB");
    expect(relTime(1000, 20000)).toBe("şimdi");
    expect(relTime(0, 5 * 60000)).toBe("5 dk önce");
  });
});

describe("byteLength", () => {
  it("matches TextEncoder for ASCII, Turkish letters, CJK, emoji and lone surrogates", () => {
    for (const s of ["", "abc", "ğüşiöçİĞ", "漢字かな", "🚀 roket", "a\uD800b", "\uDC00", "x".repeat(1000)]) {
      expect(byteLength(s)).toBe(new TextEncoder().encode(s).length);
    }
  });
});

describe("toYaml round trip", () => {
  const load = (v: unknown) => yaml.load(toYaml(v));

  it("quotes the strings that used to break or change type", () => {
    for (const s of ["@toolstash", "key:", "a: b", "yes", "No", "ON", "True", "NULL", "~", ".5", ".inf", "+1", "1e3", "0x1F", "2026-09-12", "-", "- x", "# c", "a #b", "[x]", "{x}", "*a", "&a", "!t", "|", ">", "%x", "`x`", "'q'", '"d"', " lead", "trail ", "", "tab\there", "line\nbreak", "\u0085", "<<", "=", "y", "n"]) {
      expect(load({ s }), JSON.stringify(s)).toEqual({ s });
      expect(load([s]), JSON.stringify(s)).toEqual([s]);
    }
  });

  it("keeps ordinary strings unquoted so the output stays readable", () => {
    expect(toYaml({ name: "Toolstash", city: "İstanbul", note: "hello world", url: "https://x.y/a" })).toBe(
      "name: Toolstash\ncity: İstanbul\nnote: hello world\nurl: https://x.y/a",
    );
  });

  it("quotes keys that would read back as booleans, numbers or something else", () => {
    const v = { true: 1, "123": 2, null: 3, "-1": 4, "": 5, "a b": 6, "x:y": 7, ok: 8, "my-key_1.2": 9 };
    expect(load(v)).toEqual(v);
  });

  it("round-trips thousands of random strings and keys", () => {
    let seed = 1234567;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const alphabet = ["a", "Z", "ğ", "ş", "İ", "0", "9", " ", "-", "_", ".", ":", "#", "@", "!", "*", "&", "?", "|", ">", "'", '"', "[", "]", "{", "}", ",", "%", "`", "~", "+", "=", "<", "\\", "/", "\t", "\n", "é", "漢", "🚀"];
    const word = () => Array.from({ length: Math.floor(rnd() * 9) }, () => alphabet[Math.floor(rnd() * alphabet.length)]).join("");
    for (let i = 0; i < 4000; i++) {
      const v = { [word()]: word(), list: [word(), { [word()]: word() }] };
      expect(load(v), JSON.stringify(v)).toEqual(v);
    }
  });

  it("round-trips nested structures, numbers, booleans, null and empty containers", () => {
    const v = { a: [[1, 2], [], {}, [{ b: null }]], n: -0.5, big: 12345678901, t: true, f: false, e: {}, l: [], deep: { x: { y: [1, { z: "w" }] } } };
    expect(load(v)).toEqual(v);
  });
});

describe("flatten / unflatten edge cases", () => {
  const flat = (v: unknown) => runPipe(v, { ...off, flat: "flatten" });
  const unflat = (v: unknown) => runPipe(v, { ...off, flat: "unflatten" });

  it("leaves empty containers alone instead of inventing an empty key", () => {
    expect(flat({}).value).toEqual({});
    expect(flat([]).value).toEqual([]);
    expect(flat({ a: {}, b: [] }).value).toEqual({ a: {}, b: [] });
  });

  it("reports colliding keys instead of silently dropping a value", () => {
    for (const v of [{ a: 1, "a.b": 2 }, { "a.b": 2, a: 1 }, { a: { x: 1 }, "a.y": 2 }, { "a.b": 1, "a.b.c": 2 }]) {
      const r = unflat(v);
      expect(r.steps[0].error, JSON.stringify(v)).toMatch(/çakışan anahtar/);
      expect(r.value).toEqual(v);
    }
  });

  it("never writes through the user's own objects", () => {
    const src = { "a.b": { c: 1 }, "a.b.d": 2 };
    unflat(src);
    expect(src["a.b"]).toEqual({ c: 1 });
  });

  it("still rebuilds arrays and nested paths", () => {
    expect(unflat({ "a.0": 1, "a.1": 2, "b.c.d": 3 }).value).toEqual({ a: [1, 2], b: { c: { d: 3 } } });
  });
});

describe("prototype safety", () => {
  const evil = JSON.parse('{"__proto__": {"x": 1}, "b": {"__proto__.y": 2}}');

  it("keeps __proto__ as an ordinary key through every action", () => {
    for (const tx of [{ sort: "az" }, { empty: true }, { flat: "flatten" }] as Partial<TxState>[]) {
      const r = runPipe(evil, { ...off, ...tx }).value as object;
      expect(Object.getPrototypeOf(r), JSON.stringify(tx)).toBe(Object.prototype);
      expect(JSON.stringify(r)).toContain("__proto__");
    }
  });

  it("does not pollute Object.prototype when unflattening hostile paths", () => {
    runPipe(JSON.parse('{"__proto__.polluted": 1, "constructor.prototype.polluted2": 1}'), { ...off, flat: "unflatten" });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted2).toBeUndefined();
  });

  it("jsonPath does not see inherited properties", () => {
    expect(jsonPath({ a: 1 }, "$.toString")).toBeNull();
    expect(jsonPath({ a: { b: 1 } }, "$..constructor")).toBeNull();
  });
});

describe("csv and sizes", () => {
  it("quotes header cells the same way as data cells", () => {
    expect(toCsv({ rows: [{ "a,b": 1, 'q"t': 2 }] }, ["a,b", 'q"t'])).toBe('"a,b","q""t"\n1,2');
  });

  it("scales sizes up to MB and GB", () => {
    expect(fmtBytes(512)).toBe("512 B");
    expect(fmtBytes(2048)).toBe("2.00 KB");
    expect(fmtBytes(5 * 1024 * 1024)).toBe("5.00 MB");
    expect(fmtBytes(300 * 1024 * 1024)).toBe("300.0 MB");
    expect(fmtBytes(3 * 1024 ** 3)).toBe("3.00 GB");
  });
});
