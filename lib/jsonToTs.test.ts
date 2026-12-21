import { describe, expect, it } from "vitest";
import { jsonToTypeScript } from "./jsonToTs";

describe("jsonToTypeScript", () => {
  it("converts simple flat object to interface", () => {
    const json = {
      id: 1,
      name: "Toolstash",
      active: true,
    };

    const res = jsonToTypeScript(json);
    expect(res.isValid).toBe(true);
    expect(res.data).toContain("export interface Root {");
    expect(res.data).toContain("  id: number;");
    expect(res.data).toContain("  name: string;");
    expect(res.data).toContain("  active: boolean;");
  });

  it("handles string JSON input correctly", () => {
    const jsonStr = '{"title": "Test", "count": 42}';
    const res = jsonToTypeScript(jsonStr);
    expect(res.isValid).toBe(true);
    expect(res.data).toContain("  title: string;");
    expect(res.data).toContain("  count: number;");
  });

  it("returns error for invalid JSON string", () => {
    const invalid = '{"title": "Test",';
    const res = jsonToTypeScript(invalid);
    expect(res.isValid).toBe(false);
    expect(res.error).toBeDefined();
  });

  it("extracts nested objects as PascalCase sub-interfaces", () => {
    const json = {
      project: "Toolstash",
      settings: {
        theme: "dark",
        notifications: true,
      },
    };

    const res = jsonToTypeScript(json);
    expect(res.isValid).toBe(true);
    expect(res.data).toContain("export interface Root {");
    expect(res.data).toContain("  settings: Settings;");
    expect(res.data).toContain("export interface Settings {");
    expect(res.data).toContain("  theme: string;");
    expect(res.data).toContain("  notifications: boolean;");
  });

  it("handles arrays of primitives and unions", () => {
    const json = {
      tags: ["dev", "tools"],
      mixed: [1, "two", true],
      empty: [],
    };

    const res = jsonToTypeScript(json);
    expect(res.isValid).toBe(true);
    expect(res.data).toContain("  tags: string[];");
    expect(res.data).toContain("  mixed: (number | string | boolean)[];");
    expect(res.data).toContain("  empty: unknown[];");
  });

  it("handles arrays of objects and detects optional properties", () => {
    const json = {
      users: [
        { id: 1, name: "Alice" },
        { id: 2, name: "Bob", role: "admin" },
      ],
    };

    const res = jsonToTypeScript(json);
    expect(res.isValid).toBe(true);
    expect(res.data).toContain("  users: User[];");
    expect(res.data).toContain("export interface User {");
    expect(res.data).toContain("  id: number;");
    expect(res.data).toContain("  name: string;");
    expect(res.data).toContain("  role?: string;");
  });

  it("escapes invalid JavaScript identifiers in property keys", () => {
    const json = {
      "content-type": "application/json",
      "first name": "John",
      "123": "number-key",
      "normal_key": "val",
    };

    const res = jsonToTypeScript(json);
    expect(res.isValid).toBe(true);
    expect(res.data).toContain('  "content-type": string;');
    expect(res.data).toContain('  "first name": string;');
    expect(res.data).toContain('  "123": string;');
    expect(res.data).toContain("  normal_key: string;");
  });

  it("supports type alias declaration instead of interface", () => {
    const json = {
      id: 10,
      title: "Task",
    };

    const res = jsonToTypeScript(json, { declarationType: "type" });
    expect(res.isValid).toBe(true);
    expect(res.data).toContain("export type Root = {");
    expect(res.data).toContain("  id: number;");
    expect(res.data).toContain("  title: string;");
    expect(res.data).toContain("};");
  });

  it("respects exportKeyword: false", () => {
    const json = { id: 1 };
    const res = jsonToTypeScript(json, { exportKeyword: false });
    expect(res.isValid).toBe(true);
    expect(res.data).toContain("interface Root {");
    expect(res.data).not.toContain("export interface Root");
  });

  it("respects custom rootName", () => {
    const json = { id: 1 };
    const res = jsonToTypeScript(json, { rootName: "ApiResponse" });
    expect(res.isValid).toBe(true);
    expect(res.data).toContain("export interface ApiResponse {");
  });

  it("handles root arrays properly with type alias", () => {
    const json = [
      { id: 1, name: "Item 1" },
      { id: 2, name: "Item 2" },
    ];

    const res = jsonToTypeScript(json, { rootName: "ItemCatalog" });
    expect(res.isValid).toBe(true);
    expect(res.data).toContain("export type ItemCatalog = ItemCatalogItem[];");
    expect(res.data).toContain("export interface ItemCatalogItem {");
    expect(res.data).toContain("  id: number;");
    expect(res.data).toContain("  name: string;");
  });

  it("handles root primitive properly", () => {
    const json = JSON.stringify("plain string");
    const res = jsonToTypeScript(json);
    expect(res.isValid).toBe(true);
    expect(res.data).toBe("export type Root = string;\n");
  });

  it("handles null values", () => {
    const json = {
      description: null,
    };
    const res = jsonToTypeScript(json);
    expect(res.isValid).toBe(true);
    expect(res.data).toContain("  description: null;");
  });
});
