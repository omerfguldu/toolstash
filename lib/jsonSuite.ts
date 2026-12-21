import { diagnoseJson } from "./jsonDiagnose";
export interface Tok {
  t: string;
  c: string;
  bg?: string;
}

export const SYN = {
  key: "var(--fs-syn-key)",
  str: "var(--fs-syn-str)",
  num: "var(--fs-syn-num)",
  bool: "var(--fs-syn-bool)",
  nul: "var(--fs-syn-nul)",
  pun: "var(--fs-syn-pun)",
  txt: "var(--fs-syn-txt)",
  bad: "var(--fs-syn-bad)",
  kw: "var(--fs-syn-kw)",
} as const;

// ---------- tokenizers ----------

export function tokJson(line: string): Tok[] {
  const out: Tok[] = [];
  const re =
    /("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?)(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|(true|false)|(null)|([{}[\],:])|([A-Za-z_$][\w$]*)(\s*:)?|(\s+)|(.)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m[1] !== undefined) {
      out.push({ t: m[1], c: m[2] !== undefined ? SYN.key : SYN.str });
      if (m[2]) out.push({ t: m[2], c: SYN.pun });
    } else if (m[3]) out.push({ t: m[3], c: SYN.num });
    else if (m[4]) out.push({ t: m[4], c: SYN.bool });
    else if (m[5]) out.push({ t: m[5], c: SYN.nul });
    else if (m[6]) out.push({ t: m[6], c: SYN.pun });
    else if (m[7]) {
      out.push({ t: m[7], c: m[8] !== undefined ? SYN.key : SYN.bad });
      if (m[8]) out.push({ t: m[8], c: SYN.pun });
    } else out.push({ t: m[0], c: SYN.txt });
  }
  return out;
}

export function tokTs(line: string): Tok[] {
  const out: Tok[] = [];
  const re =
    /\b(export|interface|type|const|import|from|struct|package)\b|\b(string|number|boolean|null|unknown|any|int|float64|bool)\b|("(?:\\.|[^"\\])*"|`[^`]*`)|([A-Z]\w*)|([A-Za-z_$][\w$]*)|([{}[\]();:=|,.<>])|(\s+)|(.)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const c = m[1]
      ? SYN.kw
      : m[2]
        ? SYN.bool
        : m[3]
          ? SYN.str
          : m[4]
            ? SYN.key
            : m[5]
              ? SYN.txt
              : m[6]
                ? SYN.pun
                : SYN.txt;
    out.push({ t: m[0], c });
  }
  return out;
}

export function tokYaml(line: string): Tok[] {
  const out: Tok[] = [];
  const vc = (v: string) => {
    const t = v.trim();
    if (t === "null") return SYN.nul;
    if (/^(true|false)$/.test(t)) return SYN.bool;
    if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(t)) return SYN.num;
    if (/^(\[\]|\{\})$/.test(t)) return SYN.pun;
    return SYN.str;
  };
  const m = line.match(/^(\s*(?:- )*)(.*)$/);
  const pre = m?.[1] ?? "";
  const rest = m?.[2] ?? line;
  if (pre) out.push({ t: pre, c: SYN.pun });
  const k = rest.match(/^("(?:\\.|[^"\\])*"|[^\s"][^:]*?):(\s|$)(.*)$/);
  if (k) {
    out.push({ t: k[1], c: SYN.key }, { t: ":" + k[2], c: SYN.pun });
    if (k[3]) out.push({ t: k[3], c: vc(k[3]) });
  } else if (rest) out.push({ t: rest, c: vc(rest) });
  return out;
}

export function tokCsv(line: string, i: number): Tok[] {
  return line.split(/(,)/).map((p) => ({
    t: p,
    c:
      p === ","
        ? SYN.pun
        : i === 0
          ? SYN.key
          : /^-?\d+(\.\d+)?$/.test(p)
            ? SYN.num
            : /^(true|false)$/.test(p)
              ? SYN.bool
              : SYN.str,
  }));
}

export type LineKind = "json" | "yaml" | "csv" | "plain";

/** Lines longer than this are shown uncoloured: a minified megabyte on one line would otherwise create ~10⁵ spans. */
export const MAX_COLORED_LINE = 4000;

/** Colours one line on demand, so large documents only pay for the rows that are on screen. */
export function tokenizeLine(kind: LineKind, line: string, index = 0): Tok[] {
  if (line.length > MAX_COLORED_LINE || kind === "plain") {
    return [{ t: line, c: kind === "plain" ? "var(--fs-muted-2)" : SYN.txt }];
  }
  if (kind === "yaml") return tokYaml(line);
  if (kind === "csv") return tokCsv(line, index);
  return tokJson(line);
}

// ---------- helpers ----------

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 2 : 1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(n < 10 * 1024 ** 2 ? 2 : 1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

/** UTF-8 size of a string without allocating the encoded copy (matters for megabyte inputs on every keystroke). */
export function byteLength(s: string): number {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length && (s.charCodeAt(i + 1) & 0xfc00) === 0xdc00) {
      n += 4;
      i++;
    } else n += 3;
  }
  return n;
}

export function relTime(ts: number, now = Date.now()): string {
  const d = now - ts;
  if (d < 45000) return "şimdi";
  const m = Math.round(d / 60000);
  if (m < 60) return `${m} dk önce`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} sa önce`;
  return `${Math.round(h / 24)} gün önce`;
}

export interface ErrInfo {
  line: number;
  col: number;
  reason: string;
}

/** Line and column (both 1-based) of a character offset. */
export function lineCol(text: string, pos: number): { line: number; col: number } {
  let line = 1;
  let last = -1;
  for (let i = text.indexOf("\n"); i !== -1 && i < pos; i = text.indexOf("\n", i + 1)) {
    line++;
    last = i;
  }
  return { line, col: pos - last };
}

export function errInfo(msg: string, text: string): ErrInfo {
  const d = diagnoseJson(text);
  if (d) return { ...lineCol(text, d.pos), reason: d.reason };
  // The reader found nothing (e.g. nesting too deep for it): fall back to the engine's own message.
  let line = 1;
  let col = 1;
  let pos: number | null = null;
  let m = msg.match(/line (\d+) column (\d+)/i);
  if (m) {
    line = +m[1];
    col = +m[2];
  } else if ((m = msg.match(/position (\d+)/i))) {
    pos = +m[1];
    const b = text.slice(0, pos);
    line = b.split("\n").length;
    col = pos - b.lastIndexOf("\n");
  }
  if (pos === null) {
    const ls = text.split("\n");
    pos = ls.slice(0, line - 1).reduce((a, l) => a + l.length + 1, 0) + col - 1;
  }
  const ch = text[pos];
  let reason = "Sözdizimi hatası";
  if (/property name/i.test(msg)) reason = "Anahtarlar çift tırnak içinde olmalı";
  else if (/end of|Unexpected end/i.test(msg))
    reason = "Veri beklenmedik şekilde sona erdi — kapanış parantezi eksik olabilir";
  else if (/Expected ',' or/i.test(msg)) reason = "Virgül veya kapanış parantezi bekleniyor";
  else if (/Unexpected token|unexpected character|Unexpected non-whitespace/i.test(msg))
    reason = `Beklenmeyen karakter${ch ? ` '${ch}'` : ""}`;
  return { line, col, reason };
}

export interface Issue {
  n: number;
  label: string;
}

export interface RepairPlan {
  /** Repaired and re-indented JSON. */
  text: string;
  issues: Issue[];
  /** History label, e.g. "5 sorun onarıldı: 2 tek tırnaklı metin, …". */
  label: string;
}

const ISSUE_LABEL = {
  singleQuote: "tek tırnaklı metin → çift tırnak",
  unquotedKey: "tırnaksız anahtar → tırnak içine",
  trailingComma: "sondaki fazla virgül → silinecek",
  comment: "yorum → silinecek",
  literal: "Python/JS sabiti → JSON karşılığı",
  unclosed: "eksik kapanış → tamamlanacak",
} as const;
type IssueKind = keyof typeof ISSUE_LABEL;

const LITERALS: Record<string, string> = {
  None: "null",
  True: "true",
  False: "false",
  undefined: "null",
  NaN: "null",
};

/**
 * Scans text once, tracking string/comment state, and fixes the usual hand-written-JSON slips:
 * single quotes, unquoted keys, trailing commas, comments, Python/JS literals and missing closers.
 * Quotes are only touched outside strings, so "don't" survives. Returns null when the result still
 * does not parse, so the error card and the "Tamir Et" button always agree on what is fixable.
 */
export function analyzeRepair(src: string): RepairPlan | null {
  const out: string[] = [];
  const counts: Record<IssueKind, number> = {
    singleQuote: 0,
    unquotedKey: 0,
    trailingComma: 0,
    comment: 0,
    literal: 0,
    unclosed: 0,
  };
  const stack: string[] = [];
  let pendingComma = -1;
  const sig = (s: string) => {
    out.push(s);
    pendingComma = -1;
  };
  const n = src.length;
  let i = 0;
  const isIdStart = (c: string) => /[A-Za-z_$]/.test(c);
  const isIdPart = (c: string) => /[\w$]/.test(c);

  while (i < n) {
    const c = src[i];
    if (c === " " || c === "\t" || c === "\n" || c === "\r") {
      out.push(c);
      i++;
    } else if (c === "/" && src[i + 1] === "/") {
      while (i < n && src[i] !== "\n") i++;
      counts.comment++;
    } else if (c === "/" && src[i + 1] === "*") {
      const e = src.indexOf("*/", i + 2);
      i = e === -1 ? n : e + 2;
      counts.comment++;
    } else if (c === '"') {
      let j = i + 1;
      while (j < n && src[j] !== '"') j += src[j] === "\\" ? 2 : 1;
      if (j >= n) {
        sig(src.slice(i) + '"');
        counts.unclosed++;
        i = n;
      } else {
        sig(src.slice(i, j + 1));
        i = j + 1;
      }
    } else if (c === "'") {
      let j = i + 1;
      let body = "";
      while (j < n && src[j] !== "'") {
        if (src[j] === "\\" && j + 1 < n) {
          body += src[j + 1] === "'" ? "'" : src[j] + src[j + 1];
          j += 2;
        } else {
          body += src[j] === '"' ? '\\"' : src[j];
          j++;
        }
      }
      if (j >= n) counts.unclosed++;
      else counts.singleQuote++;
      sig(`"${body}"`);
      i = Math.min(j + 1, n);
    } else if (c === "{" || c === "[") {
      stack.push(c);
      sig(c);
      i++;
    } else if (c === "}" || c === "]") {
      if (pendingComma !== -1) {
        out[pendingComma] = "";
        counts.trailingComma++;
      }
      stack.pop();
      sig(c);
      i++;
    } else if (c === ",") {
      sig(c);
      pendingComma = out.length - 1;
      i++;
    } else if (isIdStart(c)) {
      let j = i + 1;
      while (j < n && (isIdPart(src[j]) || src[j] === "-")) j++;
      const word = src.slice(i, j);
      let k = j;
      while (k < n && /\s/.test(src[k])) k++;
      if (src[k] === ":" && stack[stack.length - 1] === "{") {
        sig(`"${word}"`);
        counts.unquotedKey++;
      } else if (word in LITERALS) {
        sig(LITERALS[word]);
        counts.literal++;
      } else sig(word);
      i = j;
    } else {
      let j = i + 1;
      while (j < n && !/[\s,{}[\]"'/]/.test(src[j])) j++;
      sig(src.slice(i, j));
      i = j;
    }
  }
  if (pendingComma !== -1 && stack.length) {
    out[pendingComma] = "";
    counts.trailingComma++;
  }
  if (stack.length) {
    counts.unclosed += stack.length;
    out.push(
      stack
        .reverse()
        .map((o) => (o === "{" ? "}" : "]"))
        .join(""),
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(out.join(""));
  } catch {
    return null;
  }
  const issues = (Object.keys(ISSUE_LABEL) as IssueKind[])
    .filter((k) => counts[k] > 0)
    .map((k) => ({ n: counts[k], label: ISSUE_LABEL[k] }));
  if (!issues.length) return null;
  const total = issues.reduce((a, x) => a + x.n, 0);
  return {
    text: JSON.stringify(parsed, null, 2),
    issues,
    label: `${total} sorun onarıldı: ` + issues.map((x) => `${x.n} ${x.label.split(" →")[0]}`).join(", "),
  };
}

// ---------- transforms ----------

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj =>
  !!x && typeof x === "object" && !Array.isArray(x);

interface Counter {
  n: number;
}

/**
 * Plain `o[k] = x` with k === "__proto__" swaps the object's prototype instead of adding a key, which both
 * drops the member and (for dotted paths) can reach Object.prototype. JSON.parse happily produces such keys.
 */
const setOwn = (o: Obj, k: string, x: unknown) => {
  Object.defineProperty(o, k, { value: x, writable: true, enumerable: true, configurable: true });
};
const hasOwn = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

export function sortKeys(v: unknown, dir: 1 | -1, c: Counter): unknown {
  if (Array.isArray(v)) return v.map((x) => sortKeys(x, dir, c));
  if (isObj(v)) {
    const ks = Object.keys(v).sort((a, b) => dir * a.localeCompare(b, "tr"));
    c.n += ks.length;
    const o: Obj = {};
    ks.forEach((k) => {
      setOwn(o, k, sortKeys(v[k], dir, c));
    });
    return o;
  }
  return v;
}

export function stripEmpty(v: unknown, c: Counter): unknown {
  const empty = (x: unknown) => x === null || x === "" || x === undefined;
  if (Array.isArray(v))
    return v
      .filter((x) => {
        if (empty(x)) {
          c.n++;
          return false;
        }
        return true;
      })
      .map((x) => stripEmpty(x, c));
  if (isObj(v)) {
    const o: Obj = {};
    Object.entries(v).forEach(([k, x]) => {
      if (empty(x)) {
        c.n++;
        return;
      }
      setOwn(o, k, stripEmpty(x, c));
    });
    return o;
  }
  return v;
}

/** Minimal JSONPath: `$`, `.key`, `..key`, `.*`, `[*]`, `[n]`, `["key"]`, `['key']`. Throws on syntax errors. */
export function jsonPath(
  v: unknown,
  path: string,
): { value: unknown; count: number } | null {
  const p = (path || "").trim();
  if (p[0] !== "$") throw new Error("invalid path");
  const rest = p.slice(1);
  const re =
    /\.\.([A-Za-z_$][\w$]*)|\.([A-Za-z_$][\w$]*)|\.\*|\[\*\]|\[(\d+)\]|\["([^"]+)"\]|\['([^']+)'\]/g;
  const segs: RegExpExecArray[] = [];
  let m: RegExpExecArray | null;
  let pos = 0;
  while ((m = re.exec(rest))) {
    if (m.index !== pos) throw new Error("invalid path");
    pos = re.lastIndex;
    segs.push(m);
  }
  if (pos !== rest.length) throw new Error("invalid path");
  let cur: unknown[] = [v];
  let multi = false;
  for (const s of segs) {
    const nx: unknown[] = [];
    const key = s[2] || s[4] || s[5];
    if (s[1]) {
      multi = true;
      const name = s[1];
      const rec = (x: unknown) => {
        if (x && typeof x === "object") {
          if (isObj(x) && hasOwn(x, name)) nx.push(x[name]);
          Object.values(x).forEach(rec);
        }
      };
      cur.forEach(rec);
    } else if (key) {
      cur.forEach((x) => {
        if (isObj(x) && hasOwn(x, key)) nx.push(x[key]);
      });
    } else if (s[3] !== undefined) {
      const idx = +s[3];
      cur.forEach((x) => {
        if (Array.isArray(x) && idx < x.length) nx.push(x[idx]);
      });
    } else {
      multi = true;
      cur.forEach((x) => {
        if (x && typeof x === "object") nx.push(...Object.values(x));
      });
    }
    cur = nx;
  }
  if (!cur.length) return null;
  return { value: multi ? cur : cur[0], count: cur.length };
}

export type SortMode = "az" | "za";
export type FlatMode = "flatten" | "unflatten";
export type Target = "in" | "out" | "both";

export interface TxState {
  sort: SortMode | null;
  empty: boolean;
  mask: boolean;
  maskP: string;
  query: boolean;
  queryP: string;
  flat: FlatMode | null;
}

export type TxKind =
  | "sortAZ"
  | "sortZA"
  | "empty"
  | "query"
  | "mask"
  | "flatten"
  | "unflatten";

export const TX: Record<
  TxKind,
  { label: string; desc: string; placeholder?: string }
> = {
  sortAZ: { label: "Sırala A→Z", desc: "Tüm nesnelerde anahtarları alfabetik sıralar" },
  sortZA: { label: "Sırala Z→A", desc: "Anahtarları ters alfabetik sıralar" },
  empty: { label: "Boşları sil", desc: 'null ve "" değerli alanları kaldırır' },
  query: {
    label: "Sorgu",
    desc: "JSONPath ile alt küme seç — $.releases[*].tag",
    placeholder: "$.alan[*].id",
  },
  mask: {
    label: "Maskele",
    desc: "Adında bu sözcükler geçen alanların değerini *** yapar (nesne ve diziler dahil)",
    placeholder: "token, email",
  },
  flatten: { label: "Düzleştir", desc: 'İç içe yapıyı "a.b.c" anahtarlarına açar' },
  unflatten: { label: "Geri aç", desc: '"a.b.c" anahtarlarını iç içe yapıya çevirir' },
};

export const TARGET_LABEL: Record<Target, string> = {
  in: "Giriş",
  out: "Çıktı",
  both: "İkisi",
};

export function defaultTx(): TxState {
  return {
    sort: "az",
    empty: true,
    mask: true,
    maskP: "token, email",
    query: false,
    queryP: "$.releases",
    flat: null,
  };
}

/** State the page opens with: every action off, sensible parameters pre-filled. */
export function initialTx(): TxState {
  return {
    sort: null,
    empty: false,
    mask: false,
    maskP: "token, password, secret",
    query: false,
    queryP: "$.releases",
    flat: null,
  };
}

export function txOff(tx: TxState): TxState {
  return { ...tx, sort: null, empty: false, mask: false, query: false, flat: null };
}

export type StepId = "query" | "empty" | "mask" | "flatten" | "unflatten" | "sort";

export interface PipeStep {
  id: StepId;
  kind: TxKind;
  param: string;
}

/** Actions always run in this fixed order, regardless of the order they were switched on. */
export function pipeOf(t: TxState): PipeStep[] {
  const p: PipeStep[] = [];
  if (t.query) p.push({ id: "query", kind: "query", param: t.queryP });
  if (t.empty) p.push({ id: "empty", kind: "empty", param: "" });
  if (t.mask) p.push({ id: "mask", kind: "mask", param: t.maskP });
  if (t.flat) p.push({ id: t.flat, kind: t.flat, param: "" });
  if (t.sort)
    p.push({ id: "sort", kind: t.sort === "az" ? "sortAZ" : "sortZA", param: "" });
  return p;
}

interface StepResult {
  value?: unknown;
  effect?: string;
  error?: string;
}

export function applyStep(p: PipeStep, v: unknown): StepResult {
  const c: Counter = { n: 0 };
  switch (p.kind) {
    case "sortAZ":
      return { value: sortKeys(v, 1, c), effect: `${c.n} anahtar` };
    case "sortZA":
      return { value: sortKeys(v, -1, c), effect: `${c.n} anahtar` };
    case "empty": {
      const value = stripEmpty(v, c);
      return { value, effect: c.n ? `−${c.n} alan` : "boş yok" };
    }
    case "query": {
      let r: ReturnType<typeof jsonPath>;
      try {
        r = jsonPath(v, p.param);
      } catch {
        return { error: "geçersiz yol" };
      }
      return r ? { value: r.value, effect: `${r.count} sonuç` } : { error: "eşleşme yok" };
    }
    case "mask": {
      const terms = p.param
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      if (!terms.length) return { error: "anahtar girin" };
      // A matching key hides its whole value, objects and arrays included: masking only scalars would leak
      // everything nested under e.g. "password": {...} or "tokens": [...]. Booleans and null carry nothing to hide.
      const w = (x: unknown): unknown =>
        Array.isArray(x)
          ? x.map(w)
          : isObj(x)
            ? Object.fromEntries(
                Object.entries(x).map(([k, y]) => {
                  if (terms.some((t) => k.toLowerCase().includes(t)) && y !== null && typeof y !== "boolean") {
                    c.n++;
                    return [k, "***"];
                  }
                  return [k, w(y)];
                }),
              )
            : x;
      const value = w(v);
      return { value, effect: c.n ? `${c.n} alan` : "eşleşme yok" };
    }
    case "flatten": {
      if (!v || typeof v !== "object") return { error: "nesne değil" };
      // Nothing to flatten in an empty container: it stays as it is instead of becoming {"": {}}.
      if (Object.keys(v).length === 0) return { value: v, effect: "0 anahtar" };
      const o: Obj = {};
      const w = (x: unknown, pre: string) => {
        if (x && typeof x === "object" && Object.keys(x).length)
          Object.entries(x).forEach(([k, y]) => w(y, pre ? `${pre}.${k}` : k));
        else {
          setOwn(o, pre, x);
          c.n++;
        }
      };
      w(v, "");
      return { value: o, effect: `${c.n} anahtar` };
    }
    case "unflatten": {
      if (!isObj(v)) return { error: "düz nesne değil" };
      const root: Obj = {};
      // Containers this step created: a path may only pass through those, never through the user's own values.
      const made = new WeakSet<object>([root]);
      let clash: string | null = null;
      Object.entries(v).forEach(([k, y]) => {
        if (clash) return;
        const ps = k.split(".");
        let cur: Obj = root;
        for (let i = 0; i < ps.length; i++) {
          const q = ps[i];
          if (i === ps.length - 1) {
            if (hasOwn(cur, q)) clash = k;
            else setOwn(cur, q, y);
          } else if (!hasOwn(cur, q)) {
            const next: Obj = {};
            made.add(next);
            setOwn(cur, q, next);
            cur = next;
          } else if (isObj(cur[q]) && made.has(cur[q] as Obj)) cur = cur[q] as Obj;
          else {
            clash = k;
            break;
          }
        }
        if (!clash && ps.length > 1) c.n++;
      });
      if (clash) return { error: `çakışan anahtar: ${String(clash).slice(0, 40)}` };
      const fix = (x: unknown): unknown => {
        if (isObj(x)) {
          const ks = Object.keys(x);
          const m: Obj = {};
          ks.forEach((k) => {
            setOwn(m, k, fix(x[k]));
          });
          return ks.length && ks.every((k, i) => String(i) === k) ? ks.map((k) => m[k]) : m;
        }
        return x;
      };
      return { value: fix(root), effect: c.n ? `${c.n} yol açıldı` : "düz anahtar yok" };
    }
  }
}

export interface StepInfo {
  id: StepId;
  effect?: string;
  error?: string;
}

export function runPipe(v: unknown, tx: TxState): { value: unknown; steps: StepInfo[] } {
  const steps: StepInfo[] = [];
  let cur = v;
  for (const p of pipeOf(tx)) {
    try {
      const r = applyStep(p, cur);
      if (r.error) steps.push({ id: p.id, error: r.error });
      else {
        cur = r.value;
        steps.push({ id: p.id, effect: r.effect });
      }
    } catch {
      steps.push({ id: p.id, error: "hata" });
    }
  }
  return { value: cur, steps };
}

// ---------- table / csv / yaml ----------

export function findTable(v: unknown): { rows: Obj[]; path: string } | null {
  const q: [unknown, string][] = [[v, "$"]];
  const isIdent = (k: string) => /^[A-Za-z_$][\w$]*$/.test(k);
  while (q.length) {
    const [x, p] = q.shift()!;
    if (Array.isArray(x) && x.length && x.every(isObj)) return { rows: x as Obj[], path: p };
    if (x && typeof x === "object")
      (Array.isArray(x)
        ? x.map((y, i): [unknown, string] => [y, `${p}[${i}]`])
        : Object.entries(x).map(([k, y]): [unknown, string] => [
            y,
            isIdent(k) ? `${p}.${k}` : `${p}["${k}"]`,
          ])
      ).forEach((e) => q.push(e));
  }
  return null;
}

export function toCsv(table: { rows: Obj[] }, cols: string[]): string {
  const esc = (x: unknown) => {
    const t =
      x === undefined || x === null ? "" : typeof x === "object" ? JSON.stringify(x) : String(x);
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return [cols.map(esc).join(","), ...table.rows.map((r) => cols.map((k) => esc(r[k])).join(","))].join(
    "\n",
  );
}

/**
 * True when writing `s` unquoted would not read back as the same string: empty or padded text,
 * a leading YAML indicator, a digit or dot (numbers, dates, .inf), bool/null words in any casing
 * (including the YAML 1.1 yes/no/on/off), a ": " or " #" inside, a trailing colon, or control characters.
 */
export function yamlNeedsQuotes(s: string): boolean {
  return (
    s === "" ||
    s !== s.trim() ||
    /^[-?:,[\]{}#&*!|>'"%@`.\d+<=~]/.test(s) ||
    /^(true|false|yes|no|on|off|y|n|null)$/i.test(s) ||
    /: |\s#|:$/.test(s) ||
    [...s].some(isControlChar)
  );
}

const isControlChar = (ch: string) => {
  const c = ch.codePointAt(0) ?? 0;
  return c < 0x20 || c === 0x7f || c === 0x85 || c === 0x2028 || c === 0x2029 || c === 0xfeff;
};

const yamlString = (s: string) => (yamlNeedsQuotes(s) ? JSON.stringify(s) : s);

export function toYaml(v: unknown, ind = 0): string {
  const pad = "  ".repeat(ind);
  const sc = (x: unknown) => (x === null ? "null" : typeof x === "string" ? yamlString(x) : String(x));
  const nested = (x: unknown) => !!x && typeof x === "object" && Object.keys(x).length > 0;
  const empty = (x: unknown) => (Array.isArray(x) ? "[]" : "{}");
  if (Array.isArray(v)) {
    if (!v.length) return pad + "[]";
    return v
      .map((x) => {
        if (nested(x)) {
          const sub = toYaml(x, ind + 1).split("\n");
          sub[0] = pad + "- " + sub[0].trimStart();
          return sub.join("\n");
        }
        return pad + "- " + (x && typeof x === "object" ? empty(x) : sc(x));
      })
      .join("\n");
  }
  if (isObj(v)) {
    const e = Object.entries(v);
    if (!e.length) return pad + "{}";
    return e
      .map(([k, x]) => {
        const kk = /^[\p{L}\p{N}_.-]+$/u.test(k) ? yamlString(k) : JSON.stringify(k);
        return nested(x)
          ? `${pad}${kk}:\n${toYaml(x, ind + 1)}`
          : `${pad}${kk}: ${x && typeof x === "object" ? empty(x) : sc(x)}`;
      })
      .join("\n");
  }
  return pad + sc(v);
}

// ---------- code generators ----------

export { genGo, genTS, genZod, jsonSchemaText, schemaOf } from "./jsonTypes";

// ---------- stats ----------

export interface TypeCounts {
  string: number;
  number: number;
  boolean: number;
  null: number;
  object: number;
  array: number;
}

export function statsOf(v: unknown): {
  c: TypeCounts;
  keys: number;
  maxD: number;
  items: number;
} {
  const c: TypeCounts = { string: 0, number: 0, boolean: 0, null: 0, object: 0, array: 0 };
  let keys = 0;
  let maxD = 0;
  let items = 0;
  const w = (x: unknown, d: number) => {
    if (Array.isArray(x)) {
      c.array++;
      items += x.length;
      maxD = Math.max(maxD, d);
      x.forEach((y) => w(y, d + 1));
    } else if (isObj(x)) {
      c.object++;
      const k = Object.keys(x);
      keys += k.length;
      maxD = Math.max(maxD, d);
      k.forEach((kk) => w(x[kk], d + 1));
    } else {
      const t = x === null ? "null" : typeof x;
      if (t in c) c[t as keyof TypeCounts]++;
    }
  };
  w(v, 1);
  return { c, keys, maxD, items };
}

export const SAMPLE_JSON =
  '{"name":"Toolstash","version":"2.1.0","active":true,"license":"MIT",\n "tools":["json","yaml","xml","csv"],\n "maintainer":{"login":"toolstash","avatar":"https://avatars.githubusercontent.com/u/9919?v=4","homepage":"https://toolstash.dev","followers":1284,"sponsor":null,"email":"hello@toolstash.dev","apiToken":"ghp_9fA2kLx81QzT"},\n "releases":[{"tag":"v2.1.0","date":"2026-09-12","downloads":48210,"notes":"Ağaç görünümü ve TS üretici"},{"tag":"v2.0.0","date":"2026-06-01","downloads":31877,"notes":""}]}';
