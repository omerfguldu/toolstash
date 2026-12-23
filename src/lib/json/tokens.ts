/**
 * Reads JSON into a flat token list. Every token keeps the exact source text, so big integers,
 * trailing zeros and escapes survive formatting (JSON.parse + stringify would rewrite them).
 */

/** p punctuation, k key, s string, n number, b boolean, z null, x other (type names in TS output) */
export type TokenKind = "p" | "k" | "s" | "n" | "b" | "z" | "x";

export interface Token {
  c: TokenKind;
  x: string;
}

export interface ParsedJson {
  ok: true;
  /** `p` is where the token starts in the source */
  toks: (Token & { p: number })[];
  keys: number;
  depth: number;
}

export interface ParseFailure {
  ok: false;
  /** Offset in the source where reading stopped */
  at: number;
  want: "value" | "first-value" | "key" | "first-key" | "colon" | "after";
  /** The innermost open bracket, or "" at the top level */
  top: "{" | "[" | "";
  prev: (Token & { p: number }) | undefined;
  /** The text ran out before the document was complete */
  ended: boolean;
}

const WS = /[ \t\r\n]+/y;
// oxlint-disable-next-line no-control-regex -- JSON forbids raw control characters inside strings
const STR = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y;
const NUM = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?(?![\w.])/y;
const LIT = /(?:true|false|null)(?!\w)/y;

export function readJson(text: string): ParsedJson | ParseFailure {
  const toks: (Token & { p: number })[] = [];
  const stack: ("{" | "[")[] = [];
  let i = 0;
  let want: ParseFailure["want"] = "value";
  let keys = 0;
  let depth = 0;

  const hit = (re: RegExp) => {
    re.lastIndex = i;
    const m = re.exec(text);
    return m ? m[0] : "";
  };
  const fail = (at: number, ended: boolean): ParseFailure => ({
    ok: false,
    at,
    want,
    top: stack.at(-1) ?? "",
    prev: toks.at(-1),
    ended,
  });

  for (;;) {
    i += hit(WS).length;
    if (i >= text.length) break;
    const ch = text[i]!;
    const top = stack.at(-1);
    let tok: (Token & { p: number }) | null = null;
    let next: ParseFailure["want"] = "after";

    if (want === "value" || want === "first-value") {
      if (ch === "]" && want === "first-value") {
        // closed below
      } else if (ch === "{" || ch === "[") {
        tok = { c: "p", x: ch, p: i };
        stack.push(ch);
        depth = Math.max(depth, stack.length);
        next = ch === "{" ? "first-key" : "first-value";
      } else {
        const str = ch === '"' ? hit(STR) : "";
        const x = str || hit(NUM) || hit(LIT);
        if (x) {
          const c = str ? "s" : x === "null" ? "z" : x === "true" || x === "false" ? "b" : "n";
          tok = { c, x, p: i };
          depth = Math.max(depth, stack.length + 1);
        }
      }
    } else if (want === "key" || want === "first-key") {
      const x = hit(STR);
      if (x) {
        tok = { c: "k", x, p: i };
        keys++;
        next = "colon";
      }
    } else if (want === "colon" && ch === ":") {
      tok = { c: "p", x: ":", p: i };
      next = "value";
    } else if (want === "after" && ch === "," && top) {
      tok = { c: "p", x: ",", p: i };
      next = top === "{" ? "key" : "value";
    }

    const closable = want === "after" || want === "first-key" || want === "first-value";
    if (!tok && top && closable && ch === (top === "{" ? "}" : "]")) {
      tok = { c: "p", x: ch, p: i };
      stack.pop();
      next = "after";
    }

    if (!tok) return fail(i, false);
    toks.push(tok);
    want = next;
    i += tok.x.length;
  }

  if (stack.length || want !== "after") return fail(text.trimEnd().length, true);
  return { ok: true, toks, keys, depth };
}

/** The text of a key token, without quotes and escapes */
export function decodeString(x: string): string {
  return x.includes("\\") ? (JSON.parse(x) as string) : x.slice(1, -1);
}
