import type { Token } from "./tokens.ts";

export interface Line {
  depth: number;
  toks: Token[];
}

const isOpen = (t: Token) => t.c === "p" && (t.x === "{" || t.x === "[");
const isClose = (t: Token) => t.c === "p" && (t.x === "}" || t.x === "]");

/** Lays tokens out as indented lines. Empty objects and arrays stay on one line. */
export function toLines(toks: Token[]): Line[] {
  const lines: Line[] = [];
  let cur: Token[] = [];
  let depth = 0;
  const flush = () => {
    lines.push({ depth, toks: cur });
    cur = [];
  };

  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]!;
    if (isOpen(t)) {
      const after = toks[i + 1];
      if (after && isClose(after)) {
        cur.push({ c: "p", x: t.x + after.x });
        i++;
        continue;
      }
      cur.push(t);
      flush();
      depth++;
    } else if (isClose(t)) {
      if (cur.length) flush();
      depth--;
      cur.push(t);
      const after = toks[i + 1];
      if (after?.c === "p" && after.x === ",") {
        cur.push(after);
        i++;
      }
      flush();
    } else if (t.c === "p" && t.x === ",") {
      cur.push(t);
      flush();
    } else {
      cur.push(t.c === "p" && t.x === ":" ? { c: "p", x: ": " } : t);
    }
  }
  if (cur.length) flush();
  return lines;
}

export const joinTokens = (toks: Token[]) => {
  let out = "";
  for (const t of toks) out += t.x;
  return out;
};

export const joinLines = (lines: Line[], unit: string) =>
  lines.map((l) => unit.repeat(l.depth) + joinTokens(l.toks)).join("\n");
