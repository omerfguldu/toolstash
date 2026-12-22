/** The same document with the keys of every object in order. Works on tokens, so values keep their exact text. */
import { decodeString, type Token } from "../../../lib/json/tokens.ts";

interface Frame {
  open: Token;
  parts: { key: Token | null; name: string; toks: Token[] }[];
  key: Token | null;
}

const byName = new Intl.Collator("en");
const COMMA: Token = { c: "p", x: "," };
const COLON: Token = { c: "p", x: ":" };

export function sortKeys(toks: Token[]): Token[] {
  const frames: Frame[] = [];
  let result: Token[] = [];
  const give = (part: Token[]) => {
    const f = frames.at(-1);
    if (!f) result = part;
    else f.parts.push({ key: f.key, name: f.key ? decodeString(f.key.x) : "", toks: part });
  };

  for (const t of toks) {
    if (t.c === "p" && (t.x === "{" || t.x === "[")) {
      frames.push({ open: t, parts: [], key: null });
    } else if (t.c === "p" && (t.x === "}" || t.x === "]")) {
      const f = frames.pop()!;
      if (f.open.x === "{") f.parts.sort((a, b) => byName.compare(a.name, b.name));
      const out = [f.open];
      f.parts.forEach((part, i) => {
        if (i) out.push(COMMA);
        if (part.key) out.push(part.key, COLON);
        for (const x of part.toks) out.push(x);
      });
      out.push(t);
      give(out);
    } else if (t.c === "k") {
      frames.at(-1)!.key = t;
    } else if (t.c !== "p") {
      give([t]);
    }
  }
  return result;
}
