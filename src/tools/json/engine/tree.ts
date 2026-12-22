/** The values of a document as nodes that point back into its tokens. */
import { decodeString, type Token } from "../../../lib/json/tokens.ts";

export interface Node {
  /** First and last token of the value */
  start: number;
  end: number;
  /** null for scalars */
  kids: Node[] | null;
  isObject: boolean;
  key: string | null;
}

export function buildTree(toks: Token[]): Node {
  const stack: Node[] = [];
  let root: Node | undefined;
  let key: string | null = null;

  const add = (node: Node) => {
    const top = stack.at(-1);
    if (!top) {
      root = node;
      return;
    }
    if (top.isObject) node.key = key;
    top.kids!.push(node);
  };

  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]!;
    if (t.c === "k") key = decodeString(t.x);
    else if (t.c !== "p") add({ start: i, end: i, kids: null, isObject: false, key: null });
    else if (t.x === "{" || t.x === "[") {
      const node: Node = { start: i, end: i, kids: [], isObject: t.x === "{", key: null };
      add(node);
      stack.push(node);
    } else if (t.x === "}" || t.x === "]") stack.pop()!.end = i;
  }
  return root!;
}
