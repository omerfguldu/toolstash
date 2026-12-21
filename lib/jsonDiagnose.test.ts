import { describe, expect, it } from "vitest";
import { diagnoseJson } from "./jsonDiagnose";
import { errInfo, lineCol } from "./jsonSuite";

const at = (text: string) => {
  const d = diagnoseJson(text);
  return d && { ...lineCol(text, d.pos), reason: d.reason };
};

describe("diagnoseJson", () => {
  it("returns null for valid JSON of every shape", () => {
    for (const s of ['{"a":[1,{"b":null}],"c":"x\\u00e9\\n"}', "[]", "{}", "0", "-1.5e+3", '"s"', "true", " \n null \t", '{"a" : [ ] , "b":{ }}']) {
      expect(diagnoseJson(s), s).toBeNull();
    }
  });

  it("points at the exact place and names the problem", () => {
    expect(at('{\n  "a": 1,\n  b: 2\n}')).toMatchObject({ line: 3, col: 3, reason: "Anahtarlar çift tırnak içinde olmalı" });
    expect(at('{\n  "a": 1,\n}')).toMatchObject({ line: 3, col: 1, reason: "Sondaki fazla virgül" });
    expect(at("[1, 2,\n]")).toMatchObject({ line: 2, col: 1, reason: "Sondaki fazla virgül" });
    expect(at('{"a" 1}')).toMatchObject({ line: 1, col: 6, reason: "Anahtardan sonra ':' bekleniyor" });
    expect(at('{"a": 1 "b": 2}')).toMatchObject({ line: 1, col: 9, reason: "İki değer arasında virgül eksik" });
    expect(at("[1 2]")).toMatchObject({ col: 4, reason: "İki değer arasında virgül eksik" });
    expect(at("{'a': 1}")).toMatchObject({ col: 2, reason: expect.stringContaining("tek tırnak") });
    expect(at("{\"a\": 'x'}")).toMatchObject({ col: 7, reason: expect.stringContaining("tek tırnak") });
    expect(at('{"a": 1}}')).toMatchObject({ col: 9, reason: expect.stringContaining("fazladan içerik") });
    expect(at('{"a": }')).toMatchObject({ col: 7, reason: "Değer eksik" });
    expect(at('{"a": 1 // c\n}')).toMatchObject({ line: 1, col: 9, reason: "Yorumlara izin yok" });
  });

  it("explains the unexpected-token cases that browsers report without a position", () => {
    // V8 says: Unexpected token 'b', "...bad: 1\n]" is not valid JSON — no position at all.
    const text = '[\n  {"a": 1},\n  bad: 1\n]';
    expect(() => JSON.parse(text)).toThrow(/not valid JSON/);
    expect(at(text)).toMatchObject({ line: 3, col: 3, reason: expect.stringContaining("'bad'") });
  });

  it("names Python and JavaScript literals instead of calling them tokens", () => {
    expect(at('{"a": None}')).toMatchObject({ col: 7, reason: expect.stringContaining("'None' geçerli bir JSON sabiti değil") });
    expect(at("[undefined]")?.reason).toContain("'undefined'");
    expect(at("[NaN]")?.reason).toContain("'NaN'");
    expect(at("[trueish]")?.reason).toContain("'trueish'");
  });

  it("reports the end of input for truncated data", () => {
    for (const s of ["{", '{"a":', '{"a": 1,', "[1, 2", '{"a": [1, 2'] ) {
      const r = at(s);
      expect(r?.reason, s).toContain("sona erdi");
      expect(lineCol(s, s.length)).toMatchObject({ line: r?.line, col: r?.col });
    }
  });

  it("points an unterminated string at where it started, not at the end of the file", () => {
    expect(at('{"a": "abc')).toMatchObject({ line: 1, col: 7, reason: expect.stringContaining("kapatılmamış") });
    // a string left open on line 2 is reported there, even though the file ends on line 4
    expect(at('{\n  "a": "never closed,\n  "b": 2\n}')).toMatchObject({ line: 2 });
  });

  it("flags bad strings and escapes", () => {
    expect(at('{"a": "x\ty"}')?.reason).toContain("denetim karakteri");
    expect(at('["a\\qb"]')?.reason).toContain("'\\q'");
    expect(at('["\\u12G4"]')?.reason).toContain("\\u");
  });

  it("flags the number shapes JSON forbids", () => {
    expect(at("[01]")?.reason).toContain("0 ile başlayamaz");
    expect(at("[+1]")?.reason).toContain("'+'");
    expect(at("[.5]")?.reason).toContain("önüne 0");
    expect(at("[1.]")?.reason).toContain("Ondalık");
    expect(at("[-]")?.reason).toContain("Sayı");
    expect(at("[1e]")?.reason).toContain("rakam");
  });

  it("agrees with JSON.parse on thousands of randomly damaged documents", () => {
    let seed = 99;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const corpus = ['{"a":1,"b":[1,2,{"c":null}],"d":"x\\ny","e":-1.5e+3,"f":true}', "[1,2,3]", '{"nested":{"k":[{"x":"é"}]}}', '"str"', "123", "-0.5", "true", "null", "{}", "[]", '{"a":[[],{}]}', ' \n {"a" : 1 }\n'];
    const junk = ["'", '"', "{", "}", "[", "]", ",", ":", "\\", "/", "*", "x", "0", "1", "-", "+", ".", "e", "tru", "nul", " ", "\n", "\t", "\u0001", "None", "//c\n", "﻿", "é"];
    for (let t = 0; t < 8000; t++) {
      let s = corpus[Math.floor(rnd() * corpus.length)];
      for (let e = 1 + Math.floor(rnd() * 3); e > 0; e--) {
        const p = Math.floor(rnd() * (s.length + 1));
        const r = rnd();
        if (r < 0.4) s = s.slice(0, p) + junk[Math.floor(rnd() * junk.length)] + s.slice(p);
        else if (r < 0.75) s = s.slice(0, p) + s.slice(p + 1 + Math.floor(rnd() * 2));
        else s = s.slice(0, p);
      }
      let valid = true;
      try {
        JSON.parse(s);
      } catch {
        valid = false;
      }
      const d = diagnoseJson(s);
      expect(d === null, JSON.stringify(s)).toBe(valid);
      if (d) expect(d.pos).toBeLessThanOrEqual(s.length);
    }
  });

  it("survives absurdly deep nesting by deferring to the engine", () => {
    const deep = "[".repeat(200000);
    expect(() => diagnoseJson(deep)).not.toThrow();
    expect(errInfo("Unexpected end of JSON input", deep).line).toBe(1);
  });
});

describe("lineCol", () => {
  it("counts lines and columns 1-based, also at the very end", () => {
    expect(lineCol("ab\ncd", 0)).toEqual({ line: 1, col: 1 });
    expect(lineCol("ab\ncd", 3)).toEqual({ line: 2, col: 1 });
    expect(lineCol("ab\ncd", 5)).toEqual({ line: 2, col: 3 });
    expect(lineCol("ab\n", 3)).toEqual({ line: 2, col: 1 });
  });
});
