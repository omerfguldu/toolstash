/**
 * JSONPath without filters: $, .key, ['key'], [n], [-1], [start:end], [*], .* and ..key.
 * No expression evaluation, so a path can never run code.
 */
import type { Token } from "../../../lib/json/tokens.ts";
import type { Node } from "../../../lib/json/tree.ts";

export type Step = { deep: boolean } & (
  | { all: true }
  | { name: string }
  | { at: number }
  | { from: number | null; to: number | null }
);

const STEP =
  /(\.\.?)(\*|[^.[\]\s'"*?@(),:]+)|(\.\.)?\[\s*(?:(\*)|'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|(-?\d+)|(-?\d*)\s*:\s*(-?\d*))\s*\]/y;

/** The steps of a path, or null when the path is not valid. */
export function parsePath(source: string): Step[] | null {
  const s = source.trim();
  const steps: Step[] = [];
  if (s[0] !== "$") return null;

  for (let i = 1; i < s.length; i = STEP.lastIndex) {
    STEP.lastIndex = i;
    const m = STEP.exec(s);
    if (!m) return null;
    const [, dots, dotName, deepBracket, star, single, double, index, from, to] = m;
    const deep = dots === ".." || deepBracket === "..";

    if (dotName !== undefined) {
      steps.push(dotName === "*" ? { deep, all: true } : { deep, name: dotName });
    } else if (star) {
      steps.push({ deep, all: true });
    } else if (single !== undefined || double !== undefined) {
      const body =
        single !== undefined
          ? single.replace(/\\(.)|"/g, (x, c: string) => (x === '"' ? '\\"' : c === "'" ? "'" : x))
          : double!;
      try {
        steps.push({ deep, name: JSON.parse(`"${body}"`) as string });
      } catch {
        return null;
      }
    } else if (index !== undefined) {
      steps.push({ deep, at: Number(index) });
    } else {
      steps.push({ deep, from: from ? Number(from) : null, to: to ? Number(to) : null });
    }
  }
  return steps;
}

function pick(node: Node, step: Step, out: Node[]) {
  const { kids } = node;
  if (!kids) return;
  if ("all" in step) {
    for (const x of kids) out.push(x);
  } else if ("name" in step) {
    // The last of two equal keys wins, as in JSON.parse
    const found = node.isObject ? kids.findLast((x) => x.key === step.name) : undefined;
    if (found) out.push(found);
  } else if (!node.isObject) {
    if ("at" in step) {
      const found = kids.at(step.at);
      if (found) out.push(found);
    } else {
      out.push(...kids.slice(step.from ?? 0, step.to ?? kids.length));
    }
  }
}

export interface QueryResult {
  /** null when nothing matched */
  toks: Token[] | null;
  count: number;
}

/** A path that can name only one value gives that value; any other gives the list of matches. */
export function queryJson(toks: Token[], root: Node, steps: Step[]): QueryResult {
  let found = [root];
  for (const step of steps) {
    const next: Node[] = [];
    for (const start of found) {
      if (!step.deep) {
        pick(start, step, next);
        continue;
      }
      const todo = [start];
      while (todo.length) {
        const node = todo.pop()!;
        pick(node, step, next);
        if (node.kids) for (let i = node.kids.length - 1; i >= 0; i--) todo.push(node.kids[i]!);
      }
    }
    found = next;
  }
  if (!found.length) return { toks: null, count: 0 };

  const single = steps.every((s) => !s.deep && ("name" in s || "at" in s));
  const out: Token[] = [];
  if (!single) out.push({ c: "p", x: "[" });
  found.forEach((node, i) => {
    if (i) out.push({ c: "p", x: "," });
    for (let j = node.start; j <= node.end; j++) out.push(toks[j]!);
  });
  if (!single) out.push({ c: "p", x: "]" });
  return { toks: out, count: found.length };
}
