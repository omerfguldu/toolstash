import { decodeBase64, encodeBase64, utf8 } from "../../../lib/base64.ts";

export type Codec = "base64" | "url";
export type Direction = "encode" | "decode";

export interface Options {
  codec: Codec;
  direction: Direction;
  /** Base64 with - and _ and no padding */
  urlSafe: boolean;
  /** Leave :/?&= and the like alone, to encode a whole address */
  wholeUrl: boolean;
}

export type ConvertError = "alphabet" | "length" | "notText" | "percent" | "surrogate";

export type Result =
  | { ok: true; text: string }
  | { ok: false; error: ConvertError; at: number | null };

const fail = (error: ConvertError, at: number | null = null): Result => ({ ok: false, error, at });
const done = (text: string): Result => ({ ok: true, text });

/** Where the first run of % escapes that cannot be read starts */
function badPercent(text: string): number | null {
  for (const match of text.matchAll(/(?:%[0-9a-fA-F]{2})+|%/g)) {
    try {
      decodeURIComponent(match[0]);
    } catch {
      return match.index;
    }
  }
  return null;
}

export function convert(text: string, { codec, direction, urlSafe, wholeUrl }: Options): Result {
  if (codec === "base64") {
    if (direction === "encode") return done(encodeBase64(new TextEncoder().encode(text), urlSafe));
    const bytes = decodeBase64(text);
    if ("error" in bytes) return fail(bytes.error, "at" in bytes ? bytes.at : null);
    const decoded = utf8(bytes);
    return decoded === null ? fail("notText") : done(decoded);
  }
  try {
    if (direction === "encode") {
      return done(wholeUrl ? encodeURI(text) : encodeURIComponent(text));
    }
    return done(wholeUrl ? decodeURI(text) : decodeURIComponent(text));
  } catch {
    // Encoding only fails on half of a surrogate pair, decoding on a broken escape
    return direction === "encode" ? fail("surrogate") : fail("percent", badPercent(text));
  }
}
