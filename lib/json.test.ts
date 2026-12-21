import { describe, expect, it } from "vitest";
import {
  analyzeJson,
  buildJsonTree,
  formatBytes,
  formatJson,
  minifyJson,
  repairJson,
  sortJsonKeys,
  stripEmptyValues,
  validateJson,
} from "./json";

describe("validateJson", () => {
  it("parses valid JSON", () => {
    const result = validateJson('{"a":1}');
    expect(result.isValid).toBe(true);
    expect(result.data).toEqual({ a: 1 });
  });

  it("reports line and column for invalid JSON", () => {
    const result = validateJson('{\n  "a": 1,\n  b: 2\n}');
    expect(result.isValid).toBe(false);
    expect(result.error).toBeTruthy();
    expect(result.line).toBe(3);
    expect(result.column).toBeGreaterThan(0);
  });

  it("does not throw on empty input", () => {
    const result = validateJson("");
    expect(result.isValid).toBe(false);
    expect(result.error).toBeTruthy();
  });
});

describe("formatJson", () => {
  it("indents with the given number of spaces", () => {
    const result = formatJson('{"a":1,"b":2}', 2);
    expect(result.isValid).toBe(true);
    expect(result.data).toBe('{\n  "a": 1,\n  "b": 2\n}');
  });

  it("indents with tabs", () => {
    const result = formatJson('{"a":1}', "tab");
    expect(result.data).toBe('{\n\t"a": 1\n}');
  });

  it("propagates validation errors instead of formatting", () => {
    const result = formatJson("{invalid}", 2);
    expect(result.isValid).toBe(false);
    expect(result.data).toBeUndefined();
  });
});

describe("minifyJson", () => {
  it("collapses whitespace", () => {
    const result = minifyJson('{\n  "a": 1,\n  "b": [1, 2]\n}');
    expect(result.isValid).toBe(true);
    expect(result.data).toBe('{"a":1,"b":[1,2]}');
  });
});

describe("buildJsonTree", () => {
  it("flattens nested objects and arrays with dot/bracket paths", () => {
    const entries = buildJsonTree({ a: 1, b: { c: [true, null] } });
    const keys = entries.map((e) => e.key);
    expect(keys).toEqual(["$", "a", "b", "b.c", "b.c[0]", "b.c[1]"]);
  });

  it("describes primitive types and previews", () => {
    const entries = buildJsonTree("hello");
    expect(entries).toEqual([{ key: "$", type: "string", preview: '"hello"' }]);
  });

  it("summarizes containers by size", () => {
    const entries = buildJsonTree({ a: 1, b: 2 });
    expect(entries[0]).toEqual({
      key: "$",
      type: "object",
      preview: "{2 keys}",
    });
  });
});

describe("sortJsonKeys", () => {
  it("sorts object keys alphabetically ascending", () => {
    const input = { z: 1, a: 2, m: { y: 10, b: 20 } };
    const sorted = sortJsonKeys(input, "asc");
    expect(Object.keys(sorted as object)).toEqual(["a", "m", "z"]);
    expect(Object.keys((sorted as { m: object }).m)).toEqual(["b", "y"]);
  });

  it("sorts object keys descending", () => {
    const input = { a: 1, z: 2, b: 3 };
    const sorted = sortJsonKeys(input, "desc");
    expect(Object.keys(sorted as object)).toEqual(["z", "b", "a"]);
  });

  it("handles arrays recursively", () => {
    const input = [{ b: 1, a: 2 }, { d: 3, c: 4 }];
    const sorted = sortJsonKeys(input, "asc") as Array<Record<string, unknown>>;
    expect(Object.keys(sorted[0])).toEqual(["a", "b"]);
    expect(Object.keys(sorted[1])).toEqual(["c", "d"]);
  });
});

describe("stripEmptyValues", () => {
  it("removes null, undefined, and empty string by default", () => {
    const input = {
      name: "Toolstash",
      emptyStr: "",
      nullVal: null,
      undefVal: undefined,
      nested: {
        keep: 42,
        alsoNull: null,
      },
    };
    const cleaned = stripEmptyValues(input);
    expect(cleaned).toEqual({
      name: "Toolstash",
      nested: {
        keep: 42,
      },
    });
  });

  it("removes nulls from arrays", () => {
    const input = [1, null, "", "hello", undefined];
    const cleaned = stripEmptyValues(input);
    expect(cleaned).toEqual([1, "hello"]);
  });
});

describe("repairJson", () => {
  it("returns unchanged when already valid", () => {
    const result = repairJson('{"valid": true}');
    expect(result.isValid).toBe(true);
    expect(result.changes).toHaveLength(0);
  });

  it("repairs single quotes to double quotes", () => {
    const result = repairJson("{'name': 'Toolstash'}");
    expect(result.isValid).toBe(true);
    expect(result.repaired).toBe('{"name": "Toolstash"}');
    expect(result.changes.some((c) => c.id === "single-quotes")).toBe(true);
  });

  it("repairs unquoted keys", () => {
    const result = repairJson('{name: "Toolstash", version: 1}');
    expect(result.isValid).toBe(true);
    expect(result.repaired).toBe('{"name": "Toolstash", "version": 1}');
    expect(result.changes.some((c) => c.id === "unquoted-keys")).toBe(true);
  });

  it("repairs trailing commas", () => {
    const result = repairJson('{"items": [1, 2, 3,], "active": true,}');
    expect(result.isValid).toBe(true);
    expect(result.repaired).toBe('{"items": [1, 2, 3], "active": true}');
    expect(result.changes.some((c) => c.id === "trailing-commas")).toBe(true);
  });

  it("repairs Python literals (None, True, False)", () => {
    const result = repairJson('{"active": True, "archived": False, "deleted_at": None}');
    expect(result.isValid).toBe(true);
    expect(result.repaired).toBe('{"active": true, "archived": false, "deleted_at": null}');
    expect(result.changes.some((c) => c.id === "literals")).toBe(true);
  });

  it("removes comments", () => {
    const result = repairJson('// single line\n{"a": 1 /* block comment */}');
    expect(result.isValid).toBe(true);
    expect(JSON.parse(result.repaired)).toEqual({ a: 1 });
    expect(result.changes.some((c) => c.id.includes("comment"))).toBe(true);
  });

  it("repairs user example with trailing comma and unclosed brackets", () => {
    const input = `// Geliştirici araç seti yapılandırması
{
  id: 101,
  projectName: 'Toolstash Suite',
  version: '2.4.0',
  /* Geliştirici ve sistem ayarları */
  settings: {
    debug_mode: True,
    telemetry: False,
    cache_directory: None,
    tags: ['developer', 'tools', 'json',],
  },
  maintainers: [
    { name: 'Omer', role: 'lead', },
  ],`;
    const result = repairJson(input);
    expect(result.isValid).toBe(true);
    expect(JSON.parse(result.repaired)).toEqual({
      id: 101,
      projectName: "Toolstash Suite",
      version: "2.4.0",
      settings: {
        debug_mode: true,
        telemetry: false,
        cache_directory: null,
        tags: ["developer", "tools", "json"],
      },
      maintainers: [{ name: "Omer", role: "lead" }],
    });
  });

  describe("analyzeJson & formatBytes", () => {
    it("formats bytes accurately", () => {
      expect(formatBytes(0)).toBe("0 B");
      expect(formatBytes(500)).toBe("500 B");
      expect(formatBytes(1024)).toBe("1 KB");
      expect(formatBytes(1536)).toBe("1.5 KB");
      expect(formatBytes(1048576)).toBe("1 MB");
    });

    it("handles empty or invalid JSON analysis", () => {
      const stats = analyzeJson("");
      expect(stats.byteSize).toBe(0);
      expect(stats.charCount).toBe(0);
      expect(stats.lineCount).toBe(0);
      expect(stats.totalNodes).toBe(0);
      expect(stats.maxDepth).toBe(0);
    });

    it("computes structural metrics, counts and savings correctly", () => {
      const sample = {
        name: "Toolstash",
        tools: ["json", "yaml", "xml", "csv"],
        active: true,
        count: 42,
        meta: null,
        details: {
          nested: {
            deep: "value",
          },
        },
      };
      const input = JSON.stringify(sample, null, 2);
      const stats = analyzeJson(input, sample);

      expect(stats.byteSize).toBeGreaterThan(0);
      expect(stats.charCount).toBe(input.length);
      expect(stats.lineCount).toBe(input.split("\n").length);
      expect(stats.objectCount).toBe(3); // root, details, nested
      expect(stats.arrayCount).toBe(1); // tools
      expect(stats.stringCount).toBe(6); // name, 4 tools, deep
      expect(stats.numberCount).toBe(1); // count
      expect(stats.booleanCount).toBe(1); // active
      expect(stats.nullCount).toBe(1); // meta
      expect(stats.maxDepth).toBe(4); // root -> details -> nested -> deep
      expect(stats.totalKeys).toBe(8); // name, tools, active, count, meta, details, nested, deep
      expect(stats.savingsBytes).toBeGreaterThan(0);
      expect(stats.savingsPercent).toBeGreaterThan(0);
    });
  });
});
