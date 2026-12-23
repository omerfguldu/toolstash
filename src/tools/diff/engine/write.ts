/** A value written back as compact JSON, spelled as it was. */
import type { Value } from "./values.ts";

export interface WriteOptions {
  /** Strings become "***" and numbers 0, as masking does elsewhere */
  mask?: boolean;
  /** Longer text is cut and ends in an ellipsis */
  limit?: number;
  /** Orders the members of objects, or items of arrays, before they are written */
  order?: (value: Value) => Value[];
}

export function writeValue(value: Value, { mask, limit = Infinity, order }: WriteOptions = {}) {
  const parts: string[] = [];
  let size = 0;
  const push = (part: string) => {
    parts.push(part);
    size += part.length;
  };
  const scalar = ({ type, source }: Value) => {
    if (!mask) return source;
    return type === "string" ? '"***"' : type === "number" ? "0" : source;
  };

  const write = (current: Value) => {
    if (!current.kids) return push(scalar(current));
    const isObject = current.type === "object";
    push(isObject ? "{" : "[");
    const kids = order ? order(current) : current.kids;
    for (let i = 0; i < kids.length && size <= limit; i++) {
      if (i) push(",");
      if (isObject) push(`${kids[i]!.keySource}:`);
      write(kids[i]!);
    }
    push(isObject ? "}" : "]");
  };

  write(value);
  const text = parts.join("");
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}
