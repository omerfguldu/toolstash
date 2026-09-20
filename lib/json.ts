import {
  indentToSpace,
  type IndentOption,
  type ValidationResult,
} from "./validation";

function getLineColumn(
  text: string,
  position: number,
): {
  line: number;
  column: number;
} {
  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < position && i < text.length; i++) {
    if (text[i] === "\n") {
      line++;
      lastNewline = i;
    }
  }
  return { line, column: position - lastNewline };
}

function extractErrorLocation(
  message: string,
  input: string,
): { line: number; column: number } | null {
  const lineColumnMatch = /line (\d+) column (\d+)/.exec(message);
  if (lineColumnMatch) {
    return {
      line: Number(lineColumnMatch[1]),
      column: Number(lineColumnMatch[2]),
    };
  }
  const positionMatch = /position (\d+)/.exec(message);
  if (positionMatch) {
    return getLineColumn(input, Number(positionMatch[1]));
  }
  return null;
}

export function validateJson(input: string): ValidationResult<unknown> {
  try {
    return { isValid: true, data: JSON.parse(input) };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Geçersiz JSON";
    const location = extractErrorLocation(message, input);
    return {
      isValid: false,
      error: message,
      line: location?.line,
      column: location?.column,
    };
  }
}

export function formatJson(
  input: string,
  indent: IndentOption = 2,
): ValidationResult<string> {
  const result = validateJson(input);
  if (!result.isValid) {
    return {
      isValid: false,
      error: result.error,
      line: result.line,
      column: result.column,
    };
  }
  return {
    isValid: true,
    data: JSON.stringify(result.data, null, indentToSpace(indent)),
  };
}

export function minifyJson(input: string): ValidationResult<string> {
  const result = validateJson(input);
  if (!result.isValid) {
    return {
      isValid: false,
      error: result.error,
      line: result.line,
      column: result.column,
    };
  }
  return { isValid: true, data: JSON.stringify(result.data) };
}

export interface JsonTreeEntry {
  key: string;
  type: string;
  preview: string;
}

function jsonValueType(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function jsonValuePreview(value: unknown): string {
  const type = jsonValueType(value);
  switch (type) {
    case "array":
      return `[${(value as unknown[]).length} items]`;
    case "object":
      return `{${Object.keys(value as object).length} keys}`;
    case "string":
      return JSON.stringify(value);
    default:
      return String(value);
  }
}

export function buildJsonTree(value: unknown): JsonTreeEntry[] {
  const entries: JsonTreeEntry[] = [];

  function walk(current: unknown, path: string) {
    entries.push({
      key: path || "$",
      type: jsonValueType(current),
      preview: jsonValuePreview(current),
    });

    if (jsonValueType(current) === "object") {
      for (const [key, child] of Object.entries(
        current as Record<string, unknown>,
      )) {
        walk(child, path ? `${path}.${key}` : key);
      }
    } else if (jsonValueType(current) === "array") {
      (current as unknown[]).forEach((child, index) => {
        walk(child, `${path}[${index}]`);
      });
    }
  }

  walk(value, "");
  return entries;
}

export function sortJsonKeys(
  value: unknown,
  order: "asc" | "desc" = "asc",
): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sortJsonKeys(item, order));
  }

  const sortedObj: Record<string, unknown> = {};
  const keys = Object.keys(value as Record<string, unknown>).sort((a, b) =>
    order === "asc" ? a.localeCompare(b) : b.localeCompare(a),
  );

  for (const key of keys) {
    sortedObj[key] = sortJsonKeys(
      (value as Record<string, unknown>)[key],
      order,
    );
  }

  return sortedObj;
}

export interface StripEmptyOptions {
  stripNull?: boolean;
  stripUndefined?: boolean;
  stripEmptyString?: boolean;
  stripEmptyArrays?: boolean;
  stripEmptyObjects?: boolean;
}

export function stripEmptyValues(
  value: unknown,
  options: StripEmptyOptions = {
    stripNull: true,
    stripUndefined: true,
    stripEmptyString: true,
    stripEmptyArrays: false,
    stripEmptyObjects: false,
  },
): unknown {
  if (value === null) {
    return options.stripNull ? undefined : value;
  }
  if (value === undefined) {
    return options.stripUndefined ? undefined : value;
  }
  if (typeof value === "string" && value === "") {
    return options.stripEmptyString ? undefined : value;
  }
  if (typeof value !== "object") {
    return value;
  }

  if (Array.isArray(value)) {
    const cleanedArray: unknown[] = [];
    for (const item of value) {
      const cleaned = stripEmptyValues(item, options);
      if (cleaned !== undefined) {
        cleanedArray.push(cleaned);
      }
    }
    if (options.stripEmptyArrays && cleanedArray.length === 0) {
      return undefined;
    }
    return cleanedArray;
  }

  const cleanedObj: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    const cleaned = stripEmptyValues(val, options);
    if (cleaned !== undefined) {
      cleanedObj[key] = cleaned;
    }
  }

  if (options.stripEmptyObjects && Object.keys(cleanedObj).length === 0) {
    return undefined;
  }

  return cleanedObj;
}

export interface JsonRepairChange {
  id: string;
  description: string;
  count?: number;
}

export interface JsonRepairResult {
  repaired: string;
  isValid: boolean;
  changes: JsonRepairChange[];
  error?: string;
}

export function repairJson(input: string): JsonRepairResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      repaired: input,
      isValid: false,
      changes: [],
      error: "JSON verisi boş",
    };
  }

  // If already valid JSON, no repairs needed
  const initialCheck = validateJson(input);
  if (initialCheck.isValid) {
    return {
      repaired: input,
      isValid: true,
      changes: [],
    };
  }

  const changes: JsonRepairChange[] = [];
  let text = input;

  // 1. Comments: Remove block comments /* ... */ and line comments // ...
  const blockComments = text.match(/\/\*[\s\S]*?\*\//g);
  if (blockComments) {
    changes.push({
      id: "block-comments",
      description: "Yorum blokları (/* ... */) kaldırıldı",
      count: blockComments.length,
    });
    text = text.replace(/\/\*[\s\S]*?\*\//g, "");
  }

  const lineComments = text.match(/\/\/.*$/gm);
  if (lineComments) {
    changes.push({
      id: "line-comments",
      description: "Yorum satırları (//) kaldırıldı",
      count: lineComments.length,
    });
    text = text.replace(/\/\/.*$/gm, "");
  }

  // 2. Python / JS literals (None, True, False, undefined, NaN) not inside strings
  let literalCount = 0;
  text = text.replace(
    /("(?:\\.|[^"\\])*")|('(?:\\[\s\S]|[^'\\])*')|\b(None|True|False|undefined|NaN)\b/g,
    (match, dblStr, sglStr, literal) => {
      if (dblStr || sglStr) return match;
      literalCount++;
      switch (literal) {
        case "None":
          return "null";
        case "True":
          return "true";
        case "False":
          return "false";
        case "undefined":
          return "null";
        case "NaN":
          return "null";
        default:
          return match;
      }
    },
  );
  if (literalCount > 0) {
    changes.push({
      id: "literals",
      description: "Python/JS sabitleri dönüştürüldü (None/True/False → null/true/false)",
      count: literalCount,
    });
  }

  // 3. Single quotes to double quotes for strings & keys
  let singleQuoteCount = 0;
  text = text.replace(/'((?:\\.|[^'\\])*)'/g, (_, content) => {
    singleQuoteCount++;
    const escaped = (content as string)
      .replace(/\\'/g, "'")
      .replace(/"/g, '\\"');
    return `"${escaped}"`;
  });
  if (singleQuoteCount > 0) {
    changes.push({
      id: "single-quotes",
      description: "Tek tırnaklar çift tırnağa dönüştürüldü (' → \")",
      count: singleQuoteCount,
    });
  }

  // 4. Unquoted object keys ({ foo: 1 } -> { "foo": 1 })
  let unquotedKeyCount = 0;
  text = text.replace(
    /("(?:\\.|[^"\\])*")|([{,]\s*)([a-zA-Z_$][a-zA-Z0-9_$-]*)\s*:/g,
    (match, str, prefix, key) => {
      if (str) return str;
      unquotedKeyCount++;
      return `${prefix}"${key}":`;
    },
  );
  if (unquotedKeyCount > 0) {
    changes.push({
      id: "unquoted-keys",
      description: "Tırnaksız nesne anahtarları çift tırnak içine alındı",
      count: unquotedKeyCount,
    });
  }

  // 5. Trailing commas before } or ] or at end of text
  let trailingCommaCount = 0;
  text = text.replace(
    /("(?:\\.|[^"\\])*")|(,\s*([}\]]))/g,
    (match, str, _, closing) => {
      if (str) return str;
      trailingCommaCount++;
      return closing;
    },
  );
  // Also strip trailing comma at the very end of text before EOF
  text = text.replace(
    /("(?:\\.|[^"\\])*")|(,\s*$)/g,
    (match, str) => {
      if (str) return str;
      trailingCommaCount++;
      return "";
    },
  );

  // 6. Unclosed brackets or braces at the end
  let inString = false;
  let escape = false;
  const stack: string[] = [];

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (char === "\\") {
      escape = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (char === "{" || char === "[") {
        stack.push(char);
      } else if (char === "}") {
        if (stack.length && stack[stack.length - 1] === "{") {
          stack.pop();
        }
      } else if (char === "]") {
        if (stack.length && stack[stack.length - 1] === "[") {
          stack.pop();
        }
      }
    }
  }

  if (inString) {
    text += '"';
    changes.push({
      id: "unclosed-string",
      description: "Kapatılmamış metin tırnak ile tamamlandı",
    });
  }

  if (stack.length > 0) {
    let closing = "";
    while (stack.length > 0) {
      const open = stack.pop();
      closing += open === "{" ? "}" : "]";
    }
    text += closing;
    changes.push({
      id: "unclosed-brackets",
      description: `Kapatılmamış parantezler kapatıldı (${closing})`,
      count: closing.length,
    });

    // Remove any trailing commas that were revealed before newly closed brackets
    text = text.replace(
      /("(?:\\.|[^"\\])*")|(,\s*([}\]]))/g,
      (match, str, _, cls) => {
        if (str) return str;
        trailingCommaCount++;
        return cls;
      },
    );
  }

  if (trailingCommaCount > 0) {
    changes.push({
      id: "trailing-commas",
      description: "Sondaki fazlalık virgüller silindi (trailing commas)",
      count: trailingCommaCount,
    });
  }

  // Validate the repaired string
  const check = validateJson(text);
  return {
    repaired: text,
    isValid: check.isValid,
    changes,
    error: check.isValid ? undefined : check.error,
  };
}

export interface JsonStats {
  byteSize: number;
  charCount: number;
  lineCount: number;
  formattedSize?: number;
  minifiedSize?: number;
  savingsBytes?: number;
  savingsPercent?: number;
  totalNodes: number;
  totalKeys: number;
  objectCount: number;
  arrayCount: number;
  stringCount: number;
  numberCount: number;
  booleanCount: number;
  nullCount: number;
  maxDepth: number;
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  if (i <= 0) return `${bytes} B`;
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

function getByteLength(str: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(str).length;
  }
  return typeof Buffer !== "undefined" ? Buffer.byteLength(str, "utf8") : str.length;
}

export function analyzeJson(
  input: string,
  data?: unknown,
  formattedString?: string | null,
): JsonStats {
  const byteSize = getByteLength(input);
  const charCount = input.length;
  const lineCount = input.length === 0 ? 0 : input.split(/\r\n|\r|\n/).length;

  if (data === undefined) {
    return {
      byteSize,
      charCount,
      lineCount,
      totalNodes: 0,
      totalKeys: 0,
      objectCount: 0,
      arrayCount: 0,
      stringCount: 0,
      numberCount: 0,
      booleanCount: 0,
      nullCount: 0,
      maxDepth: 0,
    };
  }

  let totalNodes = 0;
  let totalKeys = 0;
  let objectCount = 0;
  let arrayCount = 0;
  let stringCount = 0;
  let numberCount = 0;
  let booleanCount = 0;
  let nullCount = 0;
  let maxDepth = 0;

  function traverse(value: unknown, currentDepth: number) {
    totalNodes++;
    if (currentDepth > maxDepth) {
      maxDepth = currentDepth;
    }

    if (value === null) {
      nullCount++;
      return;
    }

    if (Array.isArray(value)) {
      arrayCount++;
      for (let i = 0; i < value.length; i++) {
        traverse(value[i], currentDepth + 1);
      }
      return;
    }

    if (typeof value === "object") {
      objectCount++;
      const keys = Object.keys(value as Record<string, unknown>);
      totalKeys += keys.length;
      for (const key of keys) {
        traverse((value as Record<string, unknown>)[key], currentDepth + 1);
      }
      return;
    }

    if (typeof value === "string") {
      stringCount++;
    } else if (typeof value === "number") {
      numberCount++;
    } else if (typeof value === "boolean") {
      booleanCount++;
    }
  }

  traverse(data, 1);

  let minifiedSize: number | undefined;
  let savingsBytes: number | undefined;
  let savingsPercent: number | undefined;
  let formattedSize: number | undefined;

  try {
    const minified = JSON.stringify(data);
    minifiedSize = getByteLength(minified);
    if (byteSize > minifiedSize) {
      savingsBytes = byteSize - minifiedSize;
      savingsPercent = Math.round((savingsBytes / byteSize) * 100);
    } else {
      savingsBytes = 0;
      savingsPercent = 0;
    }

    if (formattedString) {
      formattedSize = getByteLength(formattedString);
    }
  } catch {
    // ignore
  }

  return {
    byteSize,
    charCount,
    lineCount,
    formattedSize,
    minifiedSize,
    savingsBytes,
    savingsPercent,
    totalNodes,
    totalKeys,
    objectCount,
    arrayCount,
    stringCount,
    numberCount,
    booleanCount,
    nullCount,
    maxDepth,
  };
}

export * from "./jsonToTs";

