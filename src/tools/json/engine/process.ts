import { joinLines, joinTokens, toLines } from "../../../lib/json/format.ts";
import {
  readJson,
  type ParseFailure,
  type ParsedJson,
  type Token,
} from "../../../lib/json/tokens.ts";
/** Everything the screen needs for one piece of input and one set of options. Runs in a worker. */
import { explain, type Explanation } from "./explain.ts";
import { parsePath, queryJson } from "./jsonpath.ts";
import { repairJson } from "./repair.ts";
import { sortKeys } from "./sort.ts";
import { buildTree, type Node } from "./tree.ts";
import { typesText } from "./typescript.ts";
import { tableOf, treeRows, type Table, type TreeRow } from "./views.ts";

export type View = "text" | "tree" | "table" | "ts";
export type Mode = "format" | "minify";
export type Indent = "2" | "4" | "tab";

export interface Options {
  view: View;
  mode: Mode;
  indent: Indent;
  sorted: boolean;
  /** A valid JSONPath, or "" for the whole document */
  path: string;
}

export interface Stats {
  size: number;
  minSize: number;
  keys: number;
  depth: number;
}

export interface JsonError extends Explanation {
  line: number;
  column: number;
  /** The engine's own message, shown under "details" */
  detail: string;
}

export interface Output {
  /** What Copy and Download use. "" when a query matched nothing. */
  text: string;
  language: "json" | "ts";
  noMatch: boolean;
  tree?: TreeRow[];
  table?: Table;
}

export type Result =
  | { status: "empty" }
  | { status: "error"; error: JsonError; repair: string | null }
  | { status: "ok"; stats: Stats; matches: number | null; output: Output };

const byteSize = (s: string) => new TextEncoder().encode(s).length;
export const unitOf = (indent: Indent) => (indent === "tab" ? "\t" : " ".repeat(Number(indent)));

function describe(text: string, failure: ParseFailure): Result {
  const explanation = explain(text, failure);
  const before = text.slice(0, failure.at);
  let detail = "";
  try {
    JSON.parse(text);
  } catch (e) {
    detail = (e as Error).message;
  }
  return {
    status: "error",
    error: {
      ...explanation,
      line: before.split("\n").length,
      column: failure.at - before.lastIndexOf("\n"),
      detail,
    },
    repair: repairJson(text),
  };
}

/** Keeps the last parsed document, so changing a view or an option does not read the input again. */
export function createProcessor() {
  let cache: {
    text: string;
    doc: ParsedJson | ParseFailure;
    stats?: Stats;
    root?: Node;
  } | null = null;

  return function process(text: string, options: Options): Result {
    if (!text.trim()) return { status: "empty" };
    if (cache?.text !== text) cache = { text, doc: readJson(text) };
    const { doc } = cache;
    if (!doc.ok) return describe(text, doc);

    if (!cache.stats) {
      cache.stats = {
        size: byteSize(text),
        minSize: byteSize(joinTokens(doc.toks)),
        keys: doc.keys,
        depth: doc.depth,
      };
    }

    let toks: Token[] | null = doc.toks;
    let matches: number | null = null;
    const steps = options.path ? parsePath(options.path) : null;
    if (steps) {
      cache.root ??= buildTree(doc.toks);
      const found = queryJson(doc.toks, cache.root, steps);
      toks = found.toks;
      matches = found.count;
    }

    const language = options.view === "ts" ? "ts" : "json";
    if (!toks) {
      return {
        status: "ok",
        stats: cache.stats,
        matches,
        output: { text: "", language, noMatch: true },
      };
    }
    if (options.sorted) toks = sortKeys(toks);

    const unit = unitOf(options.indent);
    const output: Output = {
      language,
      noMatch: false,
      text:
        options.view === "ts"
          ? typesText(toks, unit)
          : options.mode === "minify"
            ? joinTokens(toks)
            : joinLines(toLines(toks), unit),
    };
    if (options.view === "tree") output.tree = treeRows(toks, buildTree(toks));
    if (options.view === "table") output.table = tableOf(toks, buildTree(toks));
    return { status: "ok", stats: cache.stats, matches, output };
  };
}
