import { describe, expect, it } from "vitest";
import { genGo, genTS, genZod, jsonSchemaText, schemaOf } from "./jsonTypes";

describe("TypeScript", () => {
  it("merges every array element: missing fields become optional, differing types become unions", () => {
    const ts = genTS(
      { list: [{ id: 1, name: "a" }, { id: 2, extra: true }, { id: 1.5, name: null }] },
      "Root",
      "interface",
      true,
    );
    expect(ts).toContain("export interface ListItem {\n  id: number;\n  name?: string | null;\n  extra?: boolean;\n}");
  });

  it("keeps same-named but different shapes apart instead of dropping fields", () => {
    const ts = genTS(
      { a: { meta: { x: 1 } }, b: { meta: { y: "s" } }, c: { meta: { x: 2 } } },
      "Root",
      "interface",
      true,
    );
    expect(ts).toContain("export interface Meta {\n  x: number;\n}");
    expect(ts).toContain("export interface Meta2 {\n  y: string;\n}");
    // a and c share one type, b gets the other
    expect(ts).toMatch(/export interface A \{\n {2}meta: Meta;\n\}/);
    expect(ts).toMatch(/export interface B \{\n {2}meta: Meta2;\n\}/);
    expect(ts).toMatch(/export interface C \{\n {2}meta: Meta;\n\}/);
  });

  it("names root arrays and primitives sensibly", () => {
    expect(genTS([{ id: 1 }, { id: 2, tag: "t" }], "Root", "interface", true)).toBe(
      "export type Root = RootItem[];\n\nexport interface RootItem {\n  id: number;\n  tag?: string;\n}",
    );
    expect(genTS("hi", "Root", "type", false)).toBe("type Root = string;");
  });

  it("avoids built-in and invalid type names", () => {
    const ts = genTS({ string: { v: 1 }, "123": { z: 1 }, status: [{ s: 1 }] }, "Root", "interface", true);
    expect(ts).toContain("string: StringType;");
    expect(ts).toContain('"123": T123;');
    expect(ts).toContain("status: StatusItem[];");
  });

  it("pascal-cases the root name and supports the type-alias form", () => {
    const ts = genTS({ a: [], b: {}, c: [1, "x", null], d: [[1], ["s"]] }, "apiResponse", "type", false);
    expect(ts).toContain("type ApiResponse = {\n  a: unknown[];\n  b: B;\n  c: (number | string | null)[];\n  d: (number | string)[][];\n};");
    expect(ts).toContain("type B = {};");
  });

  it("keeps the root name even when a nested key has the same name", () => {
    const ts = genTS({ root: { x: 1 } }, "Root", "interface", true);
    expect(ts).toContain("export interface Root {\n  root: Root2;\n}");
    expect(ts).toContain("export interface Root2 {\n  x: number;\n}");
  });
});

describe("Zod", () => {
  it("declares each schema before it is used and ends with the inferred type", () => {
    const z = genZod({ user: { tags: [{ k: 1 }] } }, "Root", true);
    expect(z.indexOf("const TagSchema")).toBeLessThan(z.indexOf("const UserSchema"));
    expect(z.indexOf("const UserSchema")).toBeLessThan(z.indexOf("const RootSchema"));
    expect(z.trimEnd().endsWith("export type Root = z.infer<typeof RootSchema>;")).toBe(true);
  });

  it("references a defined schema for non-object roots with any root-name casing", () => {
    expect(genZod([1, 2], "myData", true)).toBe(
      'import { z } from "zod";\n\nexport const MyDataSchema = z.array(z.number().int());\n\nexport type MyData = z.infer<typeof MyDataSchema>;',
    );
  });

  it("never lets a nested schema take the root's name (no self-reference)", () => {
    const z = genZod({ root: { x: 1 } }, "Root", false);
    expect(z).toContain("const RootSchema = z.object({\n  root: Root2Schema,\n});");
    expect(z).toContain("const Root2Schema = z.object({\n  x: z.number().int(),\n});");
    expect(z).not.toMatch(/RootSchema = z\.object\(\{\n {2}root: RootSchema/);
  });

  it("marks optional and nullable fields", () => {
    const z = genZod({ n: [{ a: null }, { a: "s" }, {}] }, "Root", false);
    expect(z).toContain("a: z.string().nullable().optional(),");
  });
});

describe("Go", () => {
  it("makes field names valid and unique, and escapes quotes in tags", () => {
    const go = genGo({ "123": 1, a_b: 1, aB: 2, 'x"y': true }, "Root");
    const rows = go.split("\n").filter((l) => l.startsWith("  "));
    expect(rows.map((r) => r.trim().split(/\s+/)[0])).toEqual(["F123", "AB", "AB2", "XY"]);
    expect(rows[0]).toMatch(/int\s+`json:"123"`/);
    expect(rows[1]).toMatch(/int\s+`json:"a_b"`/);
    expect(rows[2]).toMatch(/int\s+`json:"aB"`/);
    expect(go).toContain('`json:"x\\"y"`');
  });

  it("uses pointers for nullable fields and omitempty for optional ones", () => {
    const go = genGo([{ id: 1, nick: null }, { id: 2, nick: "n", extra: true }], "Root");
    expect(go).toContain("type Root []RootItem");
    expect(go).toMatch(/Nick\s+\*string\s+`json:"nick"`/);
    expect(go).toMatch(/Extra\s+bool\s+`json:"extra,omitempty"`/);
  });
});

describe("JSON Schema", () => {
  it("covers every array element, not just the first", () => {
    const s = schemaOf([{ id: 1 }, { id: 1.5, extra: true }, { id: "x" }]) as {
      items: { properties: Record<string, unknown>; required: string[] };
    };
    expect(s.items.properties.id).toEqual({ anyOf: [{ type: "number" }, { type: "string" }] });
    expect(s.items.properties.extra).toEqual({ type: "boolean" });
    expect(s.items.required).toEqual(["id"]);
  });

  it("omits an empty required list and keeps draft-07 metadata", () => {
    const s = JSON.parse(jsonSchemaText({ a: [{}, { b: 1 }] }, "T"));
    expect(s.$schema).toBe("http://json-schema.org/draft-07/schema#");
    expect(s.title).toBe("T");
    expect(s.properties.a.items.required).toBeUndefined();
  });
});
