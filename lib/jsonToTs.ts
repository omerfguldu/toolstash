import { type ValidationResult } from "./validation";
import { validateJson } from "./json";

export interface JsonToTsOptions {
  rootName?: string;
  declarationType?: "interface" | "type";
  exportKeyword?: boolean;
  indentSpaces?: number;
}

const RESERVED_WORDS = new Set([
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "import",
  "in",
  "instanceof",
  "new",
  "null",
  "return",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "var",
  "void",
  "while",
  "with",
  "yield",
  "let",
  "static",
  "await",
]);

function isValidIdentifier(name: string): boolean {
  if (RESERVED_WORDS.has(name)) return false;
  return /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(name);
}

function escapePropertyKey(key: string): string {
  if (isValidIdentifier(key)) {
    return key;
  }
  return JSON.stringify(key);
}

function toPascalCase(str: string): string {
  const words = str
    .replace(/[^a-zA-Z0-9]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return "Item";
  }

  const result = words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");

  if (/^[0-9]/.test(result)) {
    return `Type${result}`;
  }

  return result;
}

function singularize(name: string): string {
  if (name.endsWith("ies") && name.length > 3) {
    return name.slice(0, -3) + "y";
  }
  if (name.endsWith("sses")) {
    return name.slice(0, -2);
  }
  if (name.endsWith("ses") || name.endsWith("xes") || name.endsWith("shes") || name.endsWith("ches")) {
    return name.slice(0, -2);
  }
  if (name.endsWith("s") && !name.endsWith("ss") && name.length > 1) {
    return name.slice(0, -1);
  }
  return name;
}

interface PropertyInfo {
  name: string;
  type: string;
  optional: boolean;
}

interface InterfaceDefinition {
  name: string;
  properties: PropertyInfo[];
}

export function jsonToTypeScript(
  input: unknown,
  options: JsonToTsOptions = {},
): ValidationResult<string> {
  const rootName = options.rootName?.trim() ? toPascalCase(options.rootName.trim()) : "Root";
  const declarationType = options.declarationType ?? "interface";
  const exportKeyword = options.exportKeyword ?? true;
  const indentSpaces = options.indentSpaces ?? 2;
  const indent = " ".repeat(indentSpaces);
  const prefix = exportKeyword ? "export " : "";

  let parsedData: unknown = input;
  if (typeof input === "string") {
    const valid = validateJson(input);
    if (!valid.isValid) {
      return {
        isValid: false,
        error: valid.error,
        line: valid.line,
        column: valid.column,
      };
    }
    parsedData = valid.data;
  }

  const interfaces: InterfaceDefinition[] = [];
  const usedNames = new Set<string>([rootName]);

  function getUniqueName(baseName: string): string {
    let name = toPascalCase(baseName);
    if (!name) name = "Item";
    let candidate = name;
    let count = 2;
    while (usedNames.has(candidate)) {
      candidate = `${name}${count}`;
      count++;
    }
    usedNames.add(candidate);
    return candidate;
  }

  function resolveType(val: unknown, contextName: string): string {
    if (val === null) {
      return "null";
    }
    if (val === undefined) {
      return "undefined";
    }
    if (typeof val === "string") {
      return "string";
    }
    if (typeof val === "number") {
      return "number";
    }
    if (typeof val === "boolean") {
      return "boolean";
    }
    if (Array.isArray(val)) {
      return resolveArrayType(val, contextName);
    }
    if (typeof val === "object") {
      return resolveObjectType(val as Record<string, unknown>, contextName);
    }
    return "unknown";
  }

  function resolveArrayType(arr: unknown[], contextName: string): string {
    if (arr.length === 0) {
      return "unknown[]";
    }

    // Check if array has objects
    const objects = arr.filter(
      (item) => item !== null && typeof item === "object" && !Array.isArray(item),
    ) as Record<string, unknown>[];

    if (objects.length > 0 && objects.length === arr.length) {
      // Array of purely objects -> merge their structures
      let singular = singularize(contextName);
      if (singular === contextName) {
        singular = `${contextName}Item`;
      }
      const itemName = getUniqueName(singular);
      const allKeys = new Set<string>();
      objects.forEach((obj) => {
        Object.keys(obj).forEach((k) => allKeys.add(k));
      });

      const properties: PropertyInfo[] = [];
      for (const key of allKeys) {
        const isPresentInAll = objects.every((obj) => key in obj);
        const typesForProp = new Set<string>();

        for (const obj of objects) {
          if (key in obj) {
            typesForProp.add(resolveType(obj[key], key));
          }
        }

        const typeString = Array.from(typesForProp).join(" | ") || "unknown";
        properties.push({
          name: key,
          type: typeString,
          optional: !isPresentInAll,
        });
      }

      interfaces.push({
        name: itemName,
        properties,
      });

      return `${itemName}[]`;
    }

    // Array of mixed types or primitives
    const typeSet = new Set<string>();
    for (const item of arr) {
      typeSet.add(resolveType(item, singularize(contextName)));
    }

    const types = Array.from(typeSet);
    if (types.length === 1) {
      return `${types[0]}[]`;
    }

    return `(${types.join(" | ")})[]`;
  }

  function resolveObjectType(
    obj: Record<string, unknown>,
    contextName: string,
  ): string {
    const interfaceName = getUniqueName(contextName);
    const properties: PropertyInfo[] = [];

    for (const [key, value] of Object.entries(obj)) {
      properties.push({
        name: key,
        type: resolveType(value, key),
        optional: false,
      });
    }

    interfaces.push({
      name: interfaceName,
      properties,
    });

    return interfaceName;
  }

  // Handle root
  if (parsedData === null || typeof parsedData !== "object") {
    const rootType = resolveType(parsedData, rootName);
    return {
      isValid: true,
      data: `${prefix}type ${rootName} = ${rootType};\n`,
    };
  }

  if (Array.isArray(parsedData)) {
    const rootArrayType = resolveArrayType(parsedData, rootName);
    const codeBlocks: string[] = [];

    // Root type alias
    codeBlocks.push(`${prefix}type ${rootName} = ${rootArrayType};`);

    // Add generated interfaces
    for (const iface of interfaces) {
      codeBlocks.push(renderInterface(iface, declarationType, prefix, indent));
    }

    return {
      isValid: true,
      data: codeBlocks.join("\n\n") + "\n",
    };
  }

  // Root is an object
  usedNames.add(rootName);
  const rootProperties: PropertyInfo[] = [];

  for (const [key, value] of Object.entries(parsedData as Record<string, unknown>)) {
    rootProperties.push({
      name: key,
      type: resolveType(value, key),
      optional: false,
    });
  }

  const rootInterface: InterfaceDefinition = {
    name: rootName,
    properties: rootProperties,
  };

  const allInterfaces = [rootInterface, ...interfaces];
  const codeBlocks = allInterfaces.map((iface) =>
    renderInterface(iface, declarationType, prefix, indent),
  );

  return {
    isValid: true,
    data: codeBlocks.join("\n\n") + "\n",
  };
}

function renderInterface(
  iface: InterfaceDefinition,
  declarationType: "interface" | "type",
  prefix: string,
  indent: string,
): string {
  if (declarationType === "type") {
    if (iface.properties.length === 0) {
      return `${prefix}type ${iface.name} = Record<string, unknown>;`;
    }
    const propLines = iface.properties.map((p) => {
      const opt = p.optional ? "?" : "";
      return `${indent}${escapePropertyKey(p.name)}${opt}: ${p.type};`;
    });
    return `${prefix}type ${iface.name} = {\n${propLines.join("\n")}\n};`;
  }

  // interface declaration
  if (iface.properties.length === 0) {
    return `${prefix}interface ${iface.name} {}`;
  }
  const propLines = iface.properties.map((p) => {
    const opt = p.optional ? "?" : "";
    return `${indent}${escapePropertyKey(p.name)}${opt}: ${p.type};`;
  });
  return `${prefix}interface ${iface.name} {\n${propLines.join("\n")}\n}`;
}
