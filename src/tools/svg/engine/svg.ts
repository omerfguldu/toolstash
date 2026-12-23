/** Turns pasted markup into one SVG that works as an image, and encodes it */

import { encodeBase64 } from "../../../lib/base64.ts";

const NAMESPACE = "http://www.w3.org/2000/svg";
const XLINK = "http://www.w3.org/1999/xlink";

/** What had to be changed for the result to show up */
export type Note =
  | { kind: "sprite"; id: string; count: number }
  | { kind: "first"; count: number }
  | { kind: "namespace" };

export type Prepared = { ok: true; svg: string; notes: Note[] } | { ok: false; error: "notSvg" };

interface Node {
  name: string;
  attributes: string;
  start: number;
  /** After the opening tag */
  inner: number;
  /** Before the closing tag */
  close: number;
  end: number;
  children: Node[];
}

// Comments and CDATA are matched so that a tag written inside them is not taken for one
const TOKEN =
  /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<(\/?)([A-Za-z_][\w:.-]*)((?:[^<>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;

/** Only as much of a parser as it takes to find elements and where they end */
function parse(source: string): Node[] {
  const root: Node[] = [];
  const open: Node[] = [];
  for (const match of source.matchAll(TOKEN)) {
    const [tag, closing, name, attributes, selfClosing] = match;
    if (!name) continue;
    if (closing) {
      const at = open.findLastIndex((node) => node.name === name);
      if (at < 0) continue;
      const node = open[at]!;
      node.close = match.index;
      node.end = match.index + tag.length;
      open.length = at;
      continue;
    }
    const after = match.index + tag.length;
    const node: Node = {
      name,
      attributes: attributes ?? "",
      start: match.index,
      inner: after,
      close: selfClosing ? after : source.length,
      end: selfClosing ? after : source.length,
      children: [],
    };
    (open.at(-1)?.children ?? root).push(node);
    if (!selfClosing) open.push(node);
  }
  return root;
}

function attributesOf(node: Node) {
  const found = new Map<string, string>();
  for (const [, name, double, single] of node.attributes.matchAll(
    /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
  )) {
    found.set(name!, double ?? single ?? "");
  }
  return found;
}

const all = (nodes: Node[]): Node[] => nodes.flatMap((node) => [node, ...all(node.children)]);

const DRAWN = /^(path|rect|circle|ellipse|line|polyline|polygon|text|image|use|foreignObject)$/;

/** Whether something shows without being referred to */
const draws = (node: Node): boolean =>
  !/^(symbol|defs)$/.test(node.name) && (DRAWN.test(node.name) || node.children.some(draws));

const strip = (source: string) =>
  source
    // CDATA is kept as it is
    .replace(/(<!\[CDATA\[[\s\S]*?\]\]>)|<!--[\s\S]*?-->/g, "$1")
    .replace(/<\?xml[\s\S]*?\?>/g, "")
    // A DOCTYPE with its own definitions is needed by the file that has it
    .replace(/<!DOCTYPE[^[>]*>/gi, "")
    .trim();

/** One symbol of a sprite as an SVG of its own */
function fromSymbol(source: string, sprite: Node | null, symbol: Node): string {
  const kept: string[] = [`xmlns="${NAMESPACE}"`];
  for (const [name, value] of attributesOf(symbol)) {
    if (name === "id" || name === "class" || name.startsWith("xmlns")) continue;
    // These size the icon inside a line of text, which would fix an image to 16px
    const text =
      name === "style"
        ? value
            .split(";")
            .filter((rule) => !/^\s*(width|height|vertical-align)\s*:/.test(rule) && rule.trim())
            .join(";")
        : value;
    if (text) kept.push(`${name}="${text.replaceAll('"', "&quot;")}"`);
  }
  // Gradients and styles may sit beside the symbols
  const shared = (sprite?.children ?? [])
    .filter((node) => node.name !== "symbol" && !draws(node))
    .map((node) => source.slice(node.start, node.end));
  const body = [...shared, source.slice(symbol.inner, symbol.close)].join("");
  return `<svg ${kept.join(" ")}>${body}</svg>`;
}

/** An SVG without its namespaces shows inside a page but not as an image */
function withNamespaces(svg: string, notes: Note[]) {
  const [root] = parse(svg);
  if (!root) return svg;
  const attributes = attributesOf(root);
  const missing: string[] = [];
  if (!attributes.has("xmlns")) missing.push(`xmlns="${NAMESPACE}"`);
  if (/\sxlink:\w+\s*=/.test(svg) && !attributes.has("xmlns:xlink")) {
    missing.push(`xmlns:xlink="${XLINK}"`);
  }
  if (!missing.length) return svg;
  notes.push({ kind: "namespace" });
  const after = root.start + "<svg".length;
  return `${svg.slice(0, after)} ${missing.join(" ")}${svg.slice(after)}`;
}

export function prepareSvg(input: string): Prepared {
  const source = strip(input);
  const roots = parse(source);
  const svgs = roots.filter((node) => node.name === "svg");
  const symbols = all(roots).filter((node) => node.name === "symbol");
  const notes: Note[] = [];

  // A sprite draws nothing by itself, so one of its symbols has to be taken out
  const holder = svgs.find((node) => all(node.children).some((child) => child.name === "symbol"));
  const standsAlone = holder ? holder.children.some(draws) : false;
  if (symbols.length && !standsAlone) {
    const wanted = all(roots)
      .filter((node) => node.name === "use")
      .map((node) => {
        const attributes = attributesOf(node);
        return (attributes.get("href") ?? attributes.get("xlink:href"))?.replace(/^#/, "");
      })
      .find((id) => symbols.some((symbol) => attributesOf(symbol).get("id") === id));
    const symbol = symbols.find((s) => attributesOf(s).get("id") === wanted) ?? symbols[0]!;
    notes.push({
      kind: "sprite",
      id: attributesOf(symbol).get("id") ?? "",
      count: symbols.length,
    });
    const svg = fromSymbol(source, holder ?? null, symbol);
    // The new root has the SVG namespace already; only xlink can still be missing
    return { ok: true, svg: withNamespaces(svg, []), notes };
  }

  const [first] = svgs;
  if (!first) return { ok: false, error: "notSvg" };
  let svg = source;
  if (svgs.length > 1) {
    notes.push({ kind: "first", count: svgs.length });
    svg = source.slice(first.start, first.end);
  }
  return { ok: true, svg: withNamespaces(svg, notes), notes };
}

export type Encoding = "base64" | "url";

/** Every byte of a character as %XX; unlike encodeURIComponent it never throws */
const percent = (char: string) =>
  Array.from(
    new TextEncoder().encode(char),
    (byte) => `%${byte.toString(16).toUpperCase().padStart(2, "0")}`,
  ).join("");

/** The markup itself in a URI, escaping only what would break it inside url("…") */
function urlEncode(svg: string) {
  return (
    svg
      // A CSS string cannot run over lines
      .replace(/\s*[\r\n]+\s*|\t/g, " ")
      // Single quotes around attributes need no escaping
      .replace(TOKEN, (tag) => (tag.startsWith("<!") ? tag : tag.replace(/="([^"']*)"/g, "='$1'")))
      .replace(/[%#<>"\\]|[^ -~]/gu, percent)
  );
}

export function encodeSvg(svg: string, encoding: Encoding = "base64") {
  const base64 = encodeBase64(new TextEncoder().encode(svg));
  const dataUri =
    encoding === "url"
      ? `data:image/svg+xml,${urlEncode(svg)}`
      : `data:image/svg+xml;base64,${base64}`;
  return { base64, dataUri, cssUrl: `url("${dataUri}")` };
}
