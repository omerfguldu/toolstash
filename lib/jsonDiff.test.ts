import { describe, expect, it } from "vitest";
import {
  computeSemanticComparison,
  normalizeAndSortJson,
  SAMPLE_MODIFIED_JSON,
  SAMPLE_ORIGINAL_JSON,
} from "./jsonDiff";

describe("jsonDiff", () => {
  describe("normalizeAndSortJson", () => {
    it("sorts keys alphabetically and formats JSON with requested indent", () => {
      const input = '{"b": 2, "a": 1}';
      const result = normalizeAndSortJson(input, 2);
      expect(result.isValid).toBe(true);
      expect(result.data).toBe('{\n  "a": 1,\n  "b": 2\n}');
    });

    it("returns error for invalid JSON", () => {
      const result = normalizeAndSortJson('{ a: 1 }');
      expect(result.isValid).toBe(false);
      expect(result.error).toBeTruthy();
    });
  });

  describe("computeSemanticComparison", () => {
    it("recognizes semantically identical JSON even when key order differs", () => {
      const json1 = '{"name": "Toolstash", "version": 1}';
      const json2 = '{"version": 1, "name": "Toolstash"}';

      const result = computeSemanticComparison(json1, json2);
      expect(result.isOriginalValid).toBe(true);
      expect(result.isModifiedValid).toBe(true);
      expect(result.isSemanticallyEqual).toBe(true);
      expect(result.originalKeyCount).toBe(2);
      expect(result.modifiedKeyCount).toBe(2);
    });

    it("detects differences when values or keys differ", () => {
      const result = computeSemanticComparison(
        SAMPLE_ORIGINAL_JSON,
        SAMPLE_MODIFIED_JSON,
      );
      expect(result.isOriginalValid).toBe(true);
      expect(result.isModifiedValid).toBe(true);
      expect(result.isSemanticallyEqual).toBe(false);
      expect(result.originalKeyCount).toBeGreaterThan(0);
      expect(result.modifiedKeyCount).toBeGreaterThan(0);
    });

    it("handles invalid JSON on either side gracefully", () => {
      const result = computeSemanticComparison("{ invalid }", '{"valid": true}');
      expect(result.isOriginalValid).toBe(false);
      expect(result.isModifiedValid).toBe(true);
      expect(result.isSemanticallyEqual).toBe(false);
      expect(result.originalError).toBeTruthy();
    });
  });
});
