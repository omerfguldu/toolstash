/**
 * TypeScript types for a document. All items of an array are merged into one shape, so a key that
 * some of them lack is optional and a value that differs becomes a union.
 */
import { joinTokens, type Line } from "../../../lib/json/format.ts";
import { decodeString, type Token } from "../../../lib/json/tokens.ts";

interface Shape {
  prims: Set<string>;
  obj: ObjectShape | null;
  arr: Shape | null;
  sign?: number;
}
interface ObjectShape {
  count: number;
  props: Map<string, Prop>;
}
interface Prop {
  shape: Shape;
  seen: number;
  lastObject: number;
  /** The key as written, quotes included */
  text: string;
}

const emptyShape = (): Shape => ({ prims: new Set(), obj: null, arr: null });
const PRIMITIVE = { s: "string", n: "number", b: "boolean", z: "null" } as const;

function shapeOf(toks: Token[]): Shape {
  const root = emptyShape();
  const stack: { obj?: ObjectShape; items?: Shape; id: number }[] = [];
  let slot = root;
  let uid = 0;

  for (const t of toks) {
    const top = stack.at(-1);
    if (t.c === "p") {
      if (t.x === "{") {
        slot.obj ??= { count: 0, props: new Map() };
        slot.obj.count++;
        stack.push({ obj: slot.obj, id: ++uid });
      } else if (t.x === "[") {
        slot.arr ??= emptyShape();
        slot = slot.arr;
        stack.push({ items: slot, id: ++uid });
      } else if (t.x === "}" || t.x === "]") stack.pop();
      else if (t.x === "," && top?.items) slot = top.items;
    } else if (t.c === "k") {
      const name = decodeString(t.x);
      const obj = top!.obj!;
      let prop = obj.props.get(name);
      if (!prop) {
        prop = { shape: emptyShape(), seen: 0, lastObject: 0, text: t.x };
        obj.props.set(name, prop);
      }
      if (prop.lastObject !== top!.id) {
        prop.lastObject = top!.id;
        prop.seen++;
      }
      slot = prop.shape;
    } else if (t.c !== "x") slot.prims.add(PRIMITIVE[t.c]);
  }
  return root;
}

const IDENTIFIER = /^[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*$/u;
/** Names that would shadow a built-in type inside the generated file */
const RESERVED = [
  "Array",
  "Boolean",
  "Date",
  "Error",
  "Function",
  "Map",
  "Number",
  "Object",
  "Promise",
  "Record",
  "Set",
  "String",
  "Symbol",
];

function pascal(key: string): string {
  const s = (key.match(/[\p{L}\p{N}]+/gu) ?? [])
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join("");
  return !s ? "Item" : /^\p{N}/u.test(s) ? `_${s}` : s;
}

const IRREGULAR: Record<string, string> = {
  aliases: "alias",
  analyses: "analysis",
  apis: "api",
  buses: "bus",
  caches: "cache",
  children: "child",
  cookies: "cookie",
  criteria: "criterion",
  indices: "index",
  matrices: "matrix",
  men: "man",
  menus: "menu",
  movies: "movie",
  news: "news",
  people: "person",
  series: "series",
  skus: "sku",
  statuses: "status",
  uris: "uri",
  women: "woman",
};

/** "users" to "User". Only the last word changes: "OrderItems" to "OrderItem". */
export function singular(name: string): string {
  const last = /(\p{Lu}+|\p{Lu}?\p{Ll}+)$/u.exec(name)?.[1];
  if (!last) return name;
  const low = last.toLowerCase();
  const one =
    IRREGULAR[low] ??
    (low.endsWith("ies") && low.length > 4
      ? `${low.slice(0, -3)}y`
      : /(ss|ch|sh|x|zz)es$/.test(low)
        ? low.slice(0, -2)
        : /[^siu]s$/.test(low) && low.length > 2
          ? low.slice(0, -1)
          : low);
  if (one === low) return name;
  const capital = last[0] === last[0]!.toUpperCase();
  return name.slice(0, -last.length) + (capital ? one[0]!.toUpperCase() + one.slice(1) : one);
}

/** The lines of the type file, in the same form as JSON lines. */
export function typeLines(toks: Token[]): Line[] {
  const root = shapeOf(toks);
  const punct = (x: string): Token => ({ c: "p", x });
  const ref = (x: string): Token => ({ c: "x", x });
  const COLOUR = { string: "s", number: "n", boolean: "b", null: "z" } as const;

  // Two objects share an interface only when their name and their contents both match
  const signs = new Map<string, number>();
  const sign = (n: Shape): number => {
    if (n.sign === undefined) {
      const obj = n.obj
        ? `{${[...n.obj.props]
            .map(
              ([k, v]) =>
                `${JSON.stringify(k)}${v.seen < n.obj!.count ? "?" : ""}:${sign(v.shape)}`,
            )
            .join(",")}}`
        : "";
      const full = [...n.prims].sort().join("|") + obj + (n.arr ? `[${sign(n.arr)}]` : "");
      let id = signs.get(full);
      if (id === undefined) signs.set(full, (id = signs.size));
      n.sign = id;
    }
    return n.sign;
  };

  const taken = new Map<string, number>(["Root", ...RESERVED].map((name) => [name, -1]));
  const queue: { name: string; obj: ObjectShape }[] = [];
  const nameFor = (obj: ObjectShape, id: number, hint: string, parent: string): string => {
    for (let i = 0; ; i++) {
      const name = i === 0 ? hint : i === 1 ? parent + hint : hint + i;
      const owner = taken.get(name);
      if (owner === undefined) {
        taken.set(name, id);
        queue.push({ name, obj });
        return name;
      }
      if (owner === id) return name;
    }
  };

  const typeOf = (
    n: Shape,
    hint: string,
    parent: string,
    inList: boolean,
  ): { union: boolean; toks: Token[] } => {
    const parts: Token[][] = [];
    for (const x of n.prims) {
      if (x !== "null") parts.push([{ c: COLOUR[x as keyof typeof COLOUR], x }]);
    }
    if (n.obj) {
      const id = sign({ prims: new Set(), obj: n.obj, arr: null });
      parts.push([ref(nameFor(n.obj, id, hint, parent))]);
    }
    if (n.arr) {
      const a = n.arr;
      if (!a.prims.size && !a.obj && !a.arr) parts.push([ref("unknown"), punct("[]")]);
      else {
        const inner = typeOf(a, inList ? hint : singular(hint), parent, true);
        parts.push(
          inner.union ? [punct("("), ...inner.toks, punct(")[]")] : [...inner.toks, punct("[]")],
        );
      }
    }
    if (n.prims.has("null")) parts.push([{ c: "z", x: "null" }]);
    return {
      union: parts.length > 1,
      toks: parts.flatMap((x, i) => (i ? [punct(" | ")].concat(x) : x)),
    };
  };

  const lines: Line[] = [];
  const line = (depth: number, ...items: Token[]) => lines.push({ depth, toks: items });
  const block = (name: string, obj: ObjectShape) => {
    const head = [punct("export interface "), ref(name)];
    if (!obj.props.size) {
      line(0, ...head, punct(" {}"));
      return;
    }
    line(0, ...head, punct(" {"));
    for (const [key, v] of obj.props) {
      const type = typeOf(v.shape, pascal(key), name, false);
      line(
        1,
        { c: "k", x: IDENTIFIER.test(key) ? key : v.text },
        punct(v.seen < obj.count ? "?: " : ": "),
        ...type.toks,
        punct(";"),
      );
    }
    line(0, punct("}"));
  };

  if (root.obj && !root.arr && !root.prims.size) block("Root", root.obj);
  else {
    // The top value is not a single object, so it cannot be an interface itself
    const type = typeOf(root, "RootItem", "", false);
    line(0, punct("export type "), ref("Root"), punct(" = "), ...type.toks, punct(";"));
  }
  for (let i = 0; i < queue.length; i++) {
    line(0);
    block(queue[i]!.name, queue[i]!.obj);
  }
  return lines;
}

export const typesText = (toks: Token[], unit: string) =>
  `${typeLines(toks)
    .map((l) => unit.repeat(l.depth) + joinTokens(l.toks))
    .join("\n")}\n`;
