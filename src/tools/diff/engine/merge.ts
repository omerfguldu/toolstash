/**
 * The source with the chosen differences applied, laid out line by line. It walks the pairs that
 * the comparison numbered, so a choice means here what it means on screen.
 */
import { joinTokens } from "../../../lib/json/format.ts";
import type { Token } from "../../../lib/json/tokens.ts";
import type { Pair, Rules } from "./match.ts";
import { BRACKETS, head, linesOf, punct, tail, type Mark } from "./rows.ts";

export interface MergedLine {
  /** Stays the same from one choice to the next, so a line that stays is not drawn anew */
  key: string;
  depth: number;
  toks: Token[];
  mark: Mark | null;
  /** The difference taken from the target that put the line here */
  diff: number | null;
  /** The first line of that difference, which says where it comes from */
  first?: boolean;
  /** Stands for this many lines that were taken out; it is not part of the document */
  gone?: number;
}

export interface Merged {
  lines: MergedLine[];
  /** For each difference, the line it is on, or the line it would be in front of */
  places: number[];
  /** Of the document as copied, in bytes */
  size: number;
}

interface Taken {
  mark: Mark;
  diff: number;
}

/** The document as copied and downloaded, indented by two spaces */
export function mergedText(lines: MergedLine[]) {
  const out: string[] = [];
  let open: number | null = null;
  for (const line of lines) {
    if (line.gone) continue;
    const text = joinTokens(line.toks);
    // Everything inside was taken out: the brackets close up
    if (open === line.depth && (text[0] === "}" || text[0] === "]")) {
      out[out.length - 1] += text;
    } else out.push("  ".repeat(line.depth) + text);
    const last = text.at(-1);
    open = last === "{" || last === "[" ? line.depth : null;
  }
  return out.join("\n");
}

export function mergePairs(root: Pair, rules: Rules, take: ReadonlySet<number>): Merged {
  const lines: MergedLine[] = [];
  const places: number[] = [];

  const taken = (diff: number | undefined) => diff !== undefined && take.has(diff);
  /** Whether the pair has a value in the merged document */
  const present = ({ a, b, diff }: Pair) => {
    if (a && b) return true;
    return a ? !taken(diff) : taken(diff);
  };

  /** A moved item whose new place was chosen goes behind what precedes it in the target */
  function inOrder(kids: Pair[]) {
    if (!kids.some((kid) => taken(kid.movedDiff))) return kids;
    const behind = new Map<Pair | null, Pair>();
    let last: Pair | null = null;
    const byTarget = kids.filter((kid) => kid.b).sort((x, y) => x.bIndex - y.bIndex);
    for (const kid of byTarget) {
      // What is not there, or stays where the source has it, says nothing about the target's order
      if (!present(kid) || (kid.movedDiff !== undefined && !taken(kid.movedDiff))) continue;
      if (kid.movedDiff !== undefined) behind.set(last, kid);
      last = kid;
    }
    const out: Pair[] = [];
    const follow = (start: Pair | undefined) => {
      for (let kid = start; kid; kid = behind.get(kid)) out.push(kid);
    };
    follow(behind.get(null));
    for (const kid of kids) {
      if (taken(kid.movedDiff)) continue;
      out.push(kid);
      follow(behind.get(kid));
    }
    return out;
  }

  /** Lays out one value, which is added to the lines with its own keys */
  function whole(pair: Pair, side: "a" | "b", depth: number, comma: boolean, by: Taken | null) {
    linesOf(pair[side]!, depth, comma, rules.sortKeys).forEach((line, n) => {
      lines.push({
        key: `${pair.entry}.${n}`,
        depth: line.depth,
        toks: line.toks,
        mark: by?.mark ?? null,
        diff: by?.diff ?? null,
      });
    });
  }

  function write(pair: Pair, depth: number, comma: boolean, inherited: Taken | null) {
    const { a, b, kids, diff, movedDiff } = pair;
    const start = lines.length;
    if (diff !== undefined) places[diff] = start;
    if (movedDiff !== undefined) places[movedDiff] = start;
    /** Marks the first line that the difference put here */
    const introduce = () => {
      const line = lines[start];
      if (line && line.diff !== null && line.diff !== inherited?.diff) line.first = true;
    };

    if (!a || !b) {
      if (present(pair)) {
        whole(
          pair,
          a ? "a" : "b",
          depth,
          comma,
          taken(diff) ? { mark: "add", diff: diff! } : inherited,
        );
        introduce();
      } else if (a && taken(diff)) {
        const gone = linesOf(a, depth, false, rules.sortKeys).length;
        lines.push({ key: `${pair.entry}-`, depth, toks: [], mark: "rem", diff: diff!, gone });
      }
      return;
    }
    if (pair.status === "ignored") return whole(pair, "a", depth, comma, inherited);

    const by: Taken | null = taken(movedDiff) ? { mark: "mov", diff: movedDiff! } : inherited;
    if (pair.typeChanged || !kids) {
      const change = taken(diff);
      whole(pair, change ? "b" : "a", depth, comma, change ? { mark: "chg", diff: diff! } : by);
      introduce();
      return;
    }

    const ordered = a.type === "array" ? inOrder(kids) : kids;
    const [open, close] = BRACKETS[a.type as "object" | "array"];
    // Whether another member follows decides the comma
    const more: boolean[] = [];
    for (let i = ordered.length - 1, seen = false; i >= 0; i--) {
      more[i] = seen;
      seen ||= present(ordered[i]!);
    }
    const line = (key: string, toks: Token[]) =>
      lines.push({ key, depth, toks, mark: by?.mark ?? null, diff: by?.diff ?? null });

    // Nothing in it, and nothing taken out of it either
    if (!ordered.some((kid) => present(kid) || (kid.a && taken(kid.diff)))) {
      line(`${pair.entry}{`, [...head(a), punct(open + close), ...tail(comma)]);
      // What could be added to it would go right here
      for (const kid of ordered) write(kid, depth + 1, false, by);
      introduce();
      return;
    }
    line(`${pair.entry}{`, [...head(a), punct(open)]);
    introduce();
    ordered.forEach((kid, i) => write(kid, depth + 1, more[i]!, by));
    line(`${pair.entry}}`, [punct(close), ...tail(comma)]);
  }

  write(root, 0, false, null);
  const size = new TextEncoder().encode(mergedText(lines)).length;
  return { lines, places, size };
}
