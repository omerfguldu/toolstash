import { formatJson, sortJsonKeys, validateJson } from "./json";
import type { IndentOption, ValidationResult } from "./validation";

export const SAMPLE_ORIGINAL_JSON = `{
  "projectName": "Toolstash Suite",
  "version": "1.0.0",
  "active": true,
  "features": [
    "json-formatter",
    "diff-checker"
  ],
  "author": {
    "name": "Omer",
    "role": "Developer"
  },
  "settings": {
    "theme": "dark",
    "cache": false
  }
}`;

export const SAMPLE_MODIFIED_JSON = `{
  "projectName": "Toolstash Suite",
  "version": "1.1.0",
  "active": true,
  "features": [
    "json-formatter",
    "json-diff",
    "converters"
  ],
  "author": {
    "name": "Omer",
    "role": "Lead Architect"
  },
  "settings": {
    "theme": "dark",
    "cache": true,
    "telemetry": false
  }
}`;

export interface SemanticComparisonResult {
  isOriginalValid: boolean;
  isModifiedValid: boolean;
  isSemanticallyEqual: boolean;
  originalError?: string;
  modifiedError?: string;
  originalKeyCount: number;
  modifiedKeyCount: number;
}

export function normalizeAndSortJson(
  input: string,
  indent: IndentOption = 2,
): ValidationResult<string> {
  const validation = validateJson(input);
  if (!validation.isValid) {
    return {
      isValid: false,
      error: validation.error,
      line: validation.line,
      column: validation.column,
    };
  }

  const sortedData = sortJsonKeys(validation.data, "asc");
  return formatJson(JSON.stringify(sortedData), indent);
}

export function computeSemanticComparison(
  original: string,
  modified: string,
): SemanticComparisonResult {
  const origValid = validateJson(original);
  const modValid = validateJson(modified);

  if (!origValid.isValid || !modValid.isValid) {
    return {
      isOriginalValid: origValid.isValid,
      isModifiedValid: modValid.isValid,
      isSemanticallyEqual: false,
      originalError: origValid.error,
      modifiedError: modValid.error,
      originalKeyCount: 0,
      modifiedKeyCount: 0,
    };
  }

  const origSorted = sortJsonKeys(origValid.data, "asc");
  const modSorted = sortJsonKeys(modValid.data, "asc");

  const origString = JSON.stringify(origSorted);
  const modString = JSON.stringify(modSorted);

  const isSemanticallyEqual = origString === modString;

  const countKeys = (obj: unknown): number => {
    let count = 0;
    const walk = (val: unknown) => {
      if (val && typeof val === "object") {
        if (Array.isArray(val)) {
          val.forEach(walk);
        } else {
          const keys = Object.keys(val);
          count += keys.length;
          keys.forEach((k) => walk((val as Record<string, unknown>)[k]));
        }
      }
    };
    walk(obj);
    return count;
  };

  return {
    isOriginalValid: true,
    isModifiedValid: true,
    isSemanticallyEqual,
    originalKeyCount: countKeys(origValid.data),
    modifiedKeyCount: countKeys(modValid.data),
  };
}
