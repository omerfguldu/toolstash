/** Turns a parse failure into plain terms: a message key and the range to underline. */
import type { ParseFailure } from "./tokens.ts";

export type ErrorCode =
  | "eCommaBracket"
  | "eCommaBrace"
  | "eCommaTwice"
  | "eKey"
  | "eWord"
  | "eCase"
  | "eSingle"
  | "eCommaMissing"
  | "eColon"
  | "eValue"
  | "eOpen"
  | "eString"
  | "eComment"
  | "eExtra"
  | "eClose"
  | "eOther";

export interface Explanation {
  code: ErrorCode;
  from: number;
  to: number;
  /** The word the message is about, and what JSON expects instead */
  x: string;
  y: string;
}

const CASING: Record<string, string> = { True: "true", False: "false", None: "null" };

export function explain(text: string, r: ParseFailure): Explanation {
  const { at, prev, top, want } = r;
  const ch = text[at] ?? "";
  const rest = text.slice(at, at + 200);
  const word = /^[\p{L}_$][\p{L}\p{N}_$-]*/u.exec(rest)?.[0] ?? "";
  const say = (code: ErrorCode, from: number, to: number, x = "", y = ""): Explanation => ({
    code,
    from,
    to,
    x,
    y,
  });
  const afterComma = prev?.c === "p" && prev.x === ",";

  if (r.ended) {
    const code =
      want === "value" && prev?.x === ":" ? "eValue" : want === "colon" ? "eColon" : "eOpen";
    return say(code, Math.max(0, at - 1), at);
  }
  if (rest.startsWith("//") || rest.startsWith("/*")) return say("eComment", at, at + 2);
  if ((ch === "]" || ch === "}") && afterComma && (ch === "]") === (top === "[")) {
    return say(ch === "]" ? "eCommaBracket" : "eCommaBrace", prev.p, at + 1);
  }
  if (ch === "," && afterComma) return say("eCommaTwice", at, at + 1);
  if (ch === "'") {
    const m = /^'(?:[^'\\\n]|\\.)*'/.exec(rest);
    return say("eSingle", at, at + (m ? m[0].length : 1));
  }
  if (ch === '"' && !/^"(?:[^"\\\n]|\\.)*"/.test(text.slice(at, at + 100_000))) {
    return say("eString", at, at + rest.split("\n")[0]!.length);
  }
  if (want === "key" || want === "first-key") {
    return word ? say("eKey", at, at + word.length, word) : say("eOther", at, at + 1);
  }
  const end = at + Math.max(1, word.length);
  if (want === "colon") return say("eColon", at, end);
  if (want === "after") {
    if (!top) return say("eExtra", at, end);
    if (ch === "]" || ch === "}") return say("eClose", at, at + 1);
    return say("eCommaMissing", at, end);
  }
  const cased = CASING[word];
  if (cased) return say("eCase", at, end, word, cased);
  if (word) {
    const unknown = !top || /^(undefined|NaN|Infinity)$/.test(word);
    return say(unknown ? "eOther" : "eWord", at, end, word);
  }
  return say(ch === "]" || ch === "}" || ch === "," ? "eValue" : "eOther", at, at + 1);
}

export interface JsonError extends Explanation {
  line: number;
  column: number;
  /** The engine's own message, shown under "details" */
  detail: string;
}

/** Where reading stopped and why, in the terms of the error card */
export function locateError(text: string, failure: ParseFailure): JsonError {
  const before = text.slice(0, failure.at);
  let detail = "";
  try {
    JSON.parse(text);
  } catch (e) {
    detail = (e as Error).message;
  }
  return {
    ...explain(text, failure),
    line: before.split("\n").length,
    column: failure.at - before.lastIndexOf("\n"),
    detail,
  };
}
