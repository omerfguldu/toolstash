"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useHistory } from "@/hooks/useHistory";
import {
  SAMPLE_JSON,
  TARGET_LABEL,
  TX,
  byteLength,
  initialTx,
  errInfo,
  findTable,
  fmtBytes,
  genGo,
  genTS,
  genZod,
  analyzeRepair,
  pipeOf,
  runPipe,
  statsOf,
  toCsv,
  toYaml,
  tokTs,
  txOff,
  type ErrInfo,
  type LineKind,
  type StepInfo,
  type Target,
  type TxKind,
  type TxState,
} from "@/lib/jsonSuite";

export type View = "code" | "tree" | "table" | "ts";
export type Lang = "json" | "yaml" | "csv";
export type Format = "pretty" | "minify";
export type Indent = 2 | 4 | "tab";
export type TsKind = "interface" | "type" | "zod" | "go";
export type Layout = "middle" | "top";

/** One-slot safety net: the state before the last operation that rewrote the input in place. */
export interface Backup {
  text: string;
  tx: TxState;
  target: Target;
  /** Name of the operation that replaced the input, e.g. "Tamir Et". */
  label: string;
  time: number;
  /** True once restored: the slot then holds the state that was just replaced ("Yeniden uygula"). */
  undone: boolean;
}

interface DocState {
  input: string;
  tx: TxState;
  target: Target;
  backup: Backup | null;
}

export interface Notice {
  kind: "ok" | "err";
  text: string;
}

export interface CodeLine {
  n: number;
  text: string;
  kind: LineKind;
  foldable: boolean;
  folded: boolean;
  /** Lines hidden inside a collapsed block, and the closing line that follows the "N satır" chip. */
  foldedCount: number;
  endText: string;
  changed: boolean;
}

export interface TreeRow {
  path: string;
  padL: number;
  foldable: boolean;
  folded: boolean;
  keyText: string;
  isIndex: boolean;
  valText: string;
  valColor: string;
  href: string;
  isUrl: boolean;
  isImg: boolean;
  typeLabel: string;
}

const EMPTY_FOLDS: Record<string, never> = {};

const sameState = (a: { text: string; tx: TxState; target: Target }, b: { text: string; tx: TxState; target: Target }) =>
  a.text === b.text && a.target === b.target && JSON.stringify(a.tx) === JSON.stringify(b.tx);

const VAL_COLOR: Record<string, string> = {
  string: "var(--fs-syn-str)",
  number: "var(--fs-syn-num)",
  boolean: "var(--fs-syn-bool)",
  null: "var(--fs-syn-nul)",
};

/** Above this many characters, parsing waits for a pause in typing instead of following every keystroke. */
const LARGE_INPUT = 100_000;

function useSettledText(text: string): string {
  const deferred = useDeferredValue(text);
  const [paused, setPaused] = useState(text);
  useEffect(() => {
    if (text.length < LARGE_INPUT) return;
    const t = setTimeout(() => setPaused(text), 250);
    return () => clearTimeout(t);
  }, [text]);
  return text.length < LARGE_INPUT ? deferred : paused;
}

export function useJsonSuite() {
  const { addEntry } = useHistory();

  const [doc, setDoc] = useState<DocState>(() => ({
    input: SAMPLE_JSON,
    tx: initialTx(),
    target: "out",
    backup: null,
  }));
  const [view, setView] = useState<View>("code");
  const [lang, setLang] = useState<Lang>("json");
  const [format, setFormat] = useState<Format>("pretty");
  const [indent, setIndent] = useState<Indent>(2);
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});
  const [treeCollapsed, setTreeCollapsed] = useState<Record<string, boolean>>({});
  const [treeQuery, setTreeQuery] = useState("");
  const resetFolds = useCallback(() => {
    setCollapsed((c) => (Object.keys(c).length ? EMPTY_FOLDS : c));
    setTreeCollapsed((c) => (Object.keys(c).length ? EMPTY_FOLDS : c));
  }, []);
  const [tsKind, setTsKind] = useState<TsKind>("interface");
  const [tsExport, setTsExport] = useState(true);
  const [tsRoot, setTsRootRaw] = useState("Root");
  const [highlight, setHighlight] = useState(true);
  const [layout, setLayout] = useState<Layout>("middle");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [cursor, setCursor] = useState({ ln: 1, col: 1 });
  const taRef = useRef<HTMLTextAreaElement>(null);

  const { input: rawInput, tx, target } = doc;

  // ---------- in-place operations & the one-slot backup ----------

  /** Rewrites the input (and/or actions) and keeps the previous state in the backup slot. */
  const commit = useCallback(
    (patch: Partial<Pick<DocState, "input" | "tx" | "target">>, label: string) => {
      setDoc((s) => {
        const next = {
          text: patch.input ?? s.input,
          tx: patch.tx ?? s.tx,
          target: patch.target ?? s.target,
        };
        const cur = { text: s.input, tx: s.tx, target: s.target };
        if (sameState(cur, next)) return s;
        return {
          input: next.text,
          tx: next.tx,
          target: next.target,
          backup: { ...cur, label, time: Date.now(), undone: false },
        };
      });
      resetFolds();
    },
    [resetFolds],
  );

  /** Swaps the current state with the backup, so a second press undoes the first and nothing is ever lost. */
  const restoreBackup = () => {
    const b = doc.backup;
    if (!b) return;
    setDoc((s) =>
      s.backup
        ? {
            input: s.backup.text,
            tx: s.backup.tx,
            target: s.backup.target,
            backup: {
              text: s.input,
              tx: s.tx,
              target: s.target,
              label: s.backup.label,
              time: Date.now(),
              undone: !s.backup.undone,
            },
          }
        : s,
    );
    resetFolds();
    setNotice({
      kind: "ok",
      text: b.undone ? `${b.label} yeniden uygulandı` : `${b.label} geri alındı`,
    });
    addEntry("JSON Suite", b.undone ? `${b.label} yeniden uygulandı` : `${b.label} geri alındı`);
  };

  // ---------- parse & pipeline ----------

  // The textarea follows every keystroke; parsing, actions and all derived views trail it so typing stays responsive on big documents.
  const settledInput = useSettledText(rawInput);
  const parse = useMemo(() => {
    const isEmpty = !settledInput.trim();
    let parsed: unknown;
    let ok = false;
    let err: ErrInfo | null = null;
    if (!isEmpty) {
      try {
        parsed = JSON.parse(settledInput);
        ok = true;
      } catch (e) {
        err = errInfo(e instanceof Error ? e.message : "", settledInput);
      }
    }
    return { isEmpty, parsed, ok, err };
  }, [settledInput]);
  const { isEmpty, parsed, ok, err } = parse;

  const pipe = useMemo(() => {
    const active = ok ? pipeOf(tx).length : 0;
    let tRes = parsed;
    let steps: StepInfo[] = [];
    if (active) {
      const r = runPipe(parsed, tx);
      tRes = r.value;
      steps = r.steps;
    }
    const inX = active > 0 && target !== "out";
    const outX = active > 0 && target !== "in";
    return {
      active,
      tRes,
      steps,
      inX,
      transformed: inX ? JSON.stringify(tRes, null, 2) : "",
      result: outX ? tRes : parsed,
      activeSteps: outX ? active : 0,
    };
  }, [ok, parsed, tx, target]);
  const { active, result, activeSteps, inX } = pipe;
  const input = inX ? pipe.transformed : rawInput;

  // ---------- input editor ----------

  const inputLines = useMemo(() => input.split("\n"), [input]);
  const maxLineLen = useMemo(() => inputLines.reduce((a, l) => Math.max(a, l.length), 0), [inputLines]);
  // Size figures follow the settled document, not the keystroke (measuring a megabyte per key press is wasted work).
  // The statistics always describe the source document, whatever the actions do to what is shown, so
  // "original → minified" and the key/depth counts all talk about the same data.
  const settledBytes = useMemo(() => byteLength(settledInput), [settledInput]);
  // The editor footer, by contrast, reports the text that is actually in the editor.
  const origBytes = useMemo(() => (inX ? byteLength(input) : settledBytes), [inX, input, settledBytes]);
  // One plan feeds the error card, the "Tamir Et" badge and the repair itself, so they can never disagree.
  const fix = useMemo(() => (err ? analyzeRepair(settledInput) : null), [err, settledInput]);
  const issues = fix?.issues ?? [];
  const issueTotal = issues.reduce((a, i) => a + i.n, 0);

  // ---------- output: table / code ----------

  const table = useMemo(() => {
    if (!ok || (view !== "table" && lang !== "csv")) return null;
    const t = findTable(result);
    if (!t) return null;
    return { ...t, cols: [...new Set(t.rows.flatMap((r) => Object.keys(r)))] };
  }, [ok, view, lang, result]);
  const csvText = useMemo(() => (table ? toCsv(table, table.cols) : ""), [table]);

  const minified = format === "minify" && lang === "json";
  const hlOn = ok && activeSteps > 0 && highlight;

  const code = useMemo(() => {
    const empty = { lines: [] as CodeLine[], text: "", blockStarts: [] as number[], changed: 0 };
    if (!ok || view !== "code") return empty;
    const plain = (n: number, text: string, kind: LineKind): CodeLine => ({
      n,
      text,
      kind,
      foldable: false,
      folded: false,
      foldedCount: 0,
      endText: "",
      changed: false,
    });
    if (lang === "yaml") {
      const text = toYaml(result);
      return { ...empty, lines: text.split("\n").map((l, i) => plain(i + 1, l, "yaml")), text };
    }
    if (lang === "csv") {
      return {
        ...empty,
        lines: table
          ? csvText.split("\n").map((l, i) => plain(i + 1, l, "csv"))
          : [plain(1, '# CSV için nesne dizisi gerekli — "Sorgu" adımıyla bir dizi seçin', "plain")],
        text: csvText,
      };
    }
    if (format === "minify") {
      const text = JSON.stringify(result);
      return { ...empty, lines: [plain(1, text, "json")], text };
    }
    const indentStr = indent === "tab" ? "\t" : " ".repeat(indent);
    const text = JSON.stringify(result, null, indentStr);
    const L = text.split("\n");
    const changed: Record<number, boolean> = {};
    if (hlOn) {
      const cnt: Record<string, number> = {};
      JSON.stringify(parsed, null, indentStr)
        .split("\n")
        .forEach((l) => {
          const t = l.replace(/,$/, "");
          cnt[t] = (cnt[t] || 0) + 1;
        });
      L.forEach((l, i) => {
        const t = l.replace(/,$/, "");
        if (cnt[t]) cnt[t]--;
        else changed[i] = true;
      });
    }
    const end: Record<number, number> = {};
    const st: number[] = [];
    for (let k = 0; k < L.length; k++) {
      const l = L[k];
      let a = 0;
      while (a < l.length && (l.charCodeAt(a) === 32 || l.charCodeAt(a) === 9)) a++;
      const first = l.charCodeAt(a);
      if (first === 125 || first === 93) {
        const o = st.pop();
        if (o !== undefined) end[o] = k;
      }
      const lastCh = l.charCodeAt(l.length - 1);
      if (lastCh === 123 || lastCh === 91) st.push(k);
    }
    const lines: CodeLine[] = [];
    let i = 0;
    while (i < L.length) {
      const idx = i;
      const isStart = end[idx] !== undefined;
      const folded = isStart && !!collapsed[idx];
      lines.push({
        n: idx + 1,
        text: L[idx],
        kind: "json",
        foldable: isStart,
        folded,
        foldedCount: folded ? end[idx] - idx - 1 : 0,
        endText: folded ? L[end[idx]].trim() : "",
        changed: !!changed[idx],
      });
      i = folded ? end[idx] + 1 : idx + 1;
    }
    return { lines, text, blockStarts: Object.keys(end).map(Number), changed: Object.keys(changed).length };
  }, [ok, view, lang, result, table, csvText, format, indent, hlOn, parsed, collapsed]);

  // ---------- output: tree ----------

  const q = treeQuery.trim().toLowerCase();
  const tree = useMemo(() => {
    const rows: TreeRow[] = [];
    const paths: string[] = [];
    if (!ok || view !== "tree") return { rows, paths };
    const isIdent = (k: string) => /^[A-Za-z_$][\w$]*$/.test(k);
    const walk = (v: unknown, path: string, key: string | number, depth: number, isIdx: boolean) => {
      const isArr = Array.isArray(v);
      const isObject = v !== null && typeof v === "object";
      const type = isArr ? "array" : v === null ? "null" : typeof v;
      if (isObject) paths.push(path);
      const folded = !q && !!treeCollapsed[path];
      const match =
        !q ||
        String(key).toLowerCase().includes(q) ||
        (!isObject && String(v).toLowerCase().includes(q));
      if (match) {
        const str = type === "string" ? String(v) : "";
        const isUrl = /^https?:\/\//.test(str);
        rows.push({
          path,
          padL: q ? 12 : 10 + depth * 18,
          foldable: isObject && !q,
          folded,
          keyText: q ? path : depth === 0 ? "root" : String(key),
          isIndex: isIdx,
          valText: isObject
            ? isArr
              ? `[ ${(v as unknown[]).length} ]`
              : `{ ${Object.keys(v as object).length} }`
            : type === "string"
              ? `"${str.length > 90 ? str.slice(0, 90) + "…" : str}"`
              : String(v),
          valColor: isObject ? "var(--fs-faint)" : VAL_COLOR[type],
          href: str,
          isUrl,
          isImg: isUrl && (/\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(str) || /avatars\./.test(str)),
          typeLabel: type,
        });
      }
      if (isObject && !folded) {
        const entries: [string | number, unknown][] = isArr
          ? (v as unknown[]).map((x, i) => [i, x])
          : Object.entries(v as object);
        entries.forEach(([k, x]) =>
          walk(
            x,
            isArr ? `${path}[${k}]` : isIdent(String(k)) ? `${path}.${k}` : `${path}["${k}"]`,
            k,
            depth + 1,
            isArr,
          ),
        );
      }
    };
    walk(result, "$", "root", 0, false);
    return { rows, paths };
  }, [ok, view, result, q, treeCollapsed]);

  // ---------- output: types ----------

  const tsRootName = tsRoot || "Root";
  const tsText = useMemo(() => {
    if (!ok || view !== "ts") return "";
    if (tsKind === "zod") return genZod(result, tsRootName, tsExport);
    if (tsKind === "go") return genGo(result, tsRootName);
    return genTS(result, tsRootName, tsKind, tsExport);
  }, [ok, view, tsKind, result, tsRootName, tsExport]);
  const tsLines = useMemo(() => tsText.split("\n").map((l) => tokTs(l)), [tsText]);

  // ---------- stats ----------

  const stats = useMemo(() => {
    if (!ok) return null;
    const minBytes = byteLength(JSON.stringify(parsed));
    const prettyBytes = byteLength(JSON.stringify(parsed, null, 2));
    const saving = settledBytes ? Math.round((1 - minBytes / settledBytes) * 100) : 0;
    const raw = statsOf(parsed);
    const defs: [string, keyof typeof raw.c, string][] = [
      ["String", "string", "#10B981"],
      ["Number", "number", "#F97316"],
      ["Boolean", "boolean", "#3B82F6"],
      ["Null", "null", "#A3A8B3"],
      ["Object", "object", "#8B5CF6"],
      ["Array", "array", "#EC4899"],
    ];
    const total = Object.values(raw.c).reduce((a, b) => a + b, 0) || 1;
    const legend = defs.map(([label, k, color]) => ({
      label,
      color,
      count: raw.c[k],
      pct: `${Math.round((raw.c[k] / total) * 100)}%`,
      width: `${(raw.c[k] / total) * 100}%`,
    }));
    const maxB = Math.max(settledBytes, prettyBytes, 1);
    const savingLabel = saving > 0 ? `−%${saving}` : "%0";
    return {
      saving,
      minBytes,
      orig: fmtBytes(settledBytes),
      min: fmtBytes(minBytes),
      savingLabel,
      keys: raw.keys,
      depth: raw.maxD,
      items: raw.items,
      segs: legend.filter((g) => g.count > 0),
      legend,
      sizes: [
        { label: "Orijinal giriş", value: fmtBytes(settledBytes), width: `${(settledBytes / maxB) * 100}%`, color: "#A3A8B3" },
        { label: "Girintili (2 boşluk)", value: fmtBytes(prettyBytes), width: `${(prettyBytes / maxB) * 100}%`, color: "#818CF8" },
        { label: `Sıkıştırılmış · ${savingLabel}`, value: fmtBytes(minBytes), width: `${(minBytes / maxB) * 100}%`, color: "#10B981" },
      ],
      structure: [
        { label: "Toplam anahtar", value: raw.keys },
        { label: "Maks. derinlik", value: raw.maxD },
        { label: "Nesne / Dizi", value: `${raw.c.object} / ${raw.c.array}` },
        { label: "Dizi öğesi", value: raw.items },
      ],
    };
  }, [ok, parsed, settledBytes]);

  // ---------- copy / download target ----------

  const out = useMemo(() => {
    if (!ok) return null;
    if (view === "ts") return { text: tsText, ext: tsKind === "go" ? ".go" : ".ts" };
    if (view === "tree") return { text: JSON.stringify(result, null, 2), ext: ".json" };
    if (view === "table") return { text: csvText, ext: ".csv" };
    return {
      text: code.text,
      ext: lang === "yaml" ? ".yaml" : lang === "csv" ? ".csv" : format === "minify" ? ".min.json" : ".json",
    };
  }, [ok, view, tsText, tsKind, result, csvText, code.text, lang, format]);

  // ---------- actions ----------

  const onInput = (v: string) => {
    resetFolds();
    if (inX) {
      // The first keystroke on a transformed input makes the transform permanent: keep the pre-transform state.
      setDoc((s) => ({
        input: v,
        tx: txOff(s.tx),
        target: "out",
        backup: { text: s.input, tx: s.tx, target: s.target, label: "Aksiyonlar", time: Date.now(), undone: false },
      }));
      setNotice({ kind: "ok", text: "Aksiyonlar girişe işlendi — artık doğrudan düzenleyebilirsiniz" });
    } else {
      setDoc((s) => ({ ...s, input: v }));
      setNotice(null);
    }
  };

  const onCursor = (el: HTMLTextAreaElement) => {
    // Counts newlines in place: slicing and splitting a megabyte on every keystroke is measurable.
    const v = el.value;
    const pos = el.selectionStart;
    let ln = 1;
    for (let i = v.indexOf("\n"); i !== -1 && i < pos; i = v.indexOf("\n", i + 1)) ln++;
    const col = pos - (pos > 0 ? v.lastIndexOf("\n", pos - 1) : -1);
    setCursor((c) => (c.ln === ln && c.col === col ? c : { ln, col }));
  };

  const toggleTx = (key: "sort" | "flat" | "empty" | "mask" | "query", val?: string) => {
    if (!ok) return;
    const next = { ...tx };
    let label: string;
    if (key === "sort") {
      const off = next.sort === val;
      next.sort = off ? null : (val as TxState["sort"]);
      label = `${TX[val === "az" ? "sortAZ" : "sortZA"].label} ${off ? "kapatıldı" : "açıldı"}`;
    } else if (key === "flat") {
      const off = next.flat === val;
      next.flat = off ? null : (val as TxState["flat"]);
      label = `${TX[val as TxKind].label} ${off ? "kapatıldı" : "açıldı"}`;
    } else {
      next[key] = !next[key];
      label = `${TX[key].label} ${next[key] ? "açıldı" : "kapatıldı"}`;
    }
    setDoc((s) => ({ ...s, tx: next }));
    setNotice(null);
    addEntry("JSON Suite", label);
  };

  const setTxParam = (k: "maskP" | "queryP", v: string) =>
    setDoc((s) => ({ ...s, tx: { ...s.tx, [k]: v } }));

  const loggedParams = useRef<{ maskP: string; queryP: string }>({
    maskP: tx.maskP,
    queryP: tx.queryP,
  });
  const commitTxParam = (k: "maskP" | "queryP", kind: "mask" | "query") => {
    if (loggedParams.current[k] === tx[k]) return;
    loggedParams.current[k] = tx[k];
    addEntry("JSON Suite", `${TX[kind].label}: ${tx[k]}`);
  };

  const resetTx = () => {
    setDoc((s) => ({ ...s, tx: txOff(s.tx) }));
    addEntry("JSON Suite", "Tüm aksiyonlar kapatıldı");
  };

  const setTarget = (v: Target) => {
    if (v === target) return;
    setDoc((s) => ({ ...s, target: v }));
    addEntry("JSON Suite", `Uygula: ${TARGET_LABEL[v]}`);
  };

  const writeBack = () => {
    if (!ok || pipe.tRes === undefined) return;
    commit(
      { input: JSON.stringify(pipe.tRes, null, 2), tx: txOff(tx), target: "out" },
      "Aksiyonlar",
    );
    addEntry("JSON Suite", "Aksiyonlar girişe kalıcı uygulandı");
  };

  const formatSource = () => {
    try {
      const v = JSON.parse(rawInput);
      commit({ input: JSON.stringify(v, null, 2) }, "Biçimlendir");
      addEntry("JSON Suite", "Giriş biçimlendirildi");
    } catch {
      setNotice({ kind: "err", text: 'Biçimlendirmek için JSON geçerli olmalı — "Tamir Et" deneyin' });
    }
  };

  const repair = () => {
    try {
      JSON.parse(rawInput);
      return;
    } catch {
      // expected: only invalid JSON is repaired
    }
    const r = analyzeRepair(rawInput);
    if (r) {
      commit({ input: r.text }, "Tamir Et");
      addEntry("JSON Suite", r.label);
    } else setNotice({ kind: "err", text: "Otomatik onarım yetmedi — işaretli satırı elle düzeltin" });
  };

  const goToError = () => {
    const ta = taRef.current;
    if (!ta || !err) return;
    const lines = input.split("\n");
    const off = lines.slice(0, err.line - 1).reduce((a, l) => a + l.length + 1, 0);
    ta.focus();
    ta.setSelectionRange(off, off + (lines[err.line - 1] || "").length);
    setCursor({ ln: err.line, col: 1 });
  };

  const clear = () => {
    if (rawInput) commit({ input: "" }, "Temizle");
  };
  const loadSample = () => commit({ input: SAMPLE_JSON }, "Örnek yükle");

  const readFile = (f: File | undefined) => {
    if (!f) return;
    if (!/json|text/.test(f.type) && !/\.(json|txt)$/i.test(f.name)) {
      setNotice({ kind: "err", text: `"${f.name}" desteklenmiyor — .json dosyası seçin` });
      return;
    }
    const r = new FileReader();
    r.onload = () => {
      commit({ input: String(r.result) }, "Dosya yükle");
      addEntry("JSON Suite", `${f.name} yüklendi · ${fmtBytes(f.size)}`);
    };
    r.readAsText(f);
  };

  const fetchUrl = async (url: string): Promise<string | null> => {
    const u = url.trim();
    if (!u) return null;
    try {
      const res = await fetch(u);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const txt = await res.text();
      JSON.parse(txt);
      let host = u;
      try {
        host = new URL(u).host;
      } catch {
        // keep the raw URL as the label
      }
      commit({ input: txt }, "URL'den çek");
      addEntry("JSON Suite", `${host} adresinden alındı · ${fmtBytes(byteLength(txt))}`);
      return null;
    } catch (e) {
      return `İstek başarısız: ${(e instanceof Error && e.message) || "ağ hatası"}`;
    }
  };

  const toggleFold = (i: number) => setCollapsed((c) => ({ ...c, [i]: !c[i] }));
  const toggleTree = (p: string) => setTreeCollapsed((c) => ({ ...c, [p]: !c[p] }));
  const expandAll = () => (view === "tree" ? setTreeCollapsed(EMPTY_FOLDS) : setCollapsed(EMPTY_FOLDS));
  const collapseAll = () => {
    if (view === "tree") {
      const o: Record<string, boolean> = {};
      tree.paths.forEach((p) => {
        if (p !== "$") o[p] = true;
      });
      setTreeCollapsed(o);
    } else {
      const o: Record<number, boolean> = {};
      code.blockStarts.forEach((i) => {
        if (i !== 0) o[i] = true;
      });
      setCollapsed(o);
    }
  };

  const setTsRoot = (v: string) => setTsRootRaw(v.replace(/[^\w$]/g, ""));

  const logOutput = (what: string) => addEntry("JSON Suite", what);

  return {
    // state
    input,
    rawInput,
    tx,
    target,
    view,
    lang,
    format,
    indent,
    treeQuery,
    tsKind,
    tsExport,
    tsRoot,
    highlight,
    layout,
    notice,
    cursor,
    taRef,
    // derived
    isEmpty,
    ok,
    err,
    active,
    activeSteps,
    inX,
    steps: pipe.steps,
    result,
    inputLines,
    maxLineLen,
    origBytes,
    issues,
    issueTotal,
    canRepair: !!fix,
    table,
    code,
    minified,
    hlOn,
    tree,
    q,
    tsText,
    tsLines,
    stats,
    out,
    backup: doc.backup,
    // setters
    setView,
    setLang,
    setFormat,
    setIndent,
    setTreeQuery,
    setTsKind,
    setTsExport,
    setTsRoot,
    setHighlight,
    setLayout,
    setNotice,
    restoreBackup,
    // actions
    onInput,
    onCursor,
    toggleTx,
    setTxParam,
    commitTxParam,
    resetTx,
    setTarget,
    writeBack,
    formatSource,
    repair,
    goToError,
    clear,
    loadSample,
    readFile,
    fetchUrl,
    toggleFold,
    toggleTree,
    expandAll,
    collapseAll,
    logOutput,
  };
}

export type JsonSuiteModel = ReturnType<typeof useJsonSuite>;
