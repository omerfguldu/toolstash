"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { copyToClipboard } from "@/lib/clipboard";
import { byteLength, fmtBytes, SYN, tokenizeLine } from "@/lib/jsonSuite";
import { cn } from "@/lib/utils";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconChevronDown,
  IconCode,
  IconCollapseAll,
  IconCopy,
  IconDownload,
  IconExpandAll,
  IconExternal,
  IconSearch,
  IconSparkleSingle,
  IconTable,
  IconTree,
} from "./icons";
import { FocusBtn, Seg, Switch } from "./primitives";
import type { Indent, JsonSuiteModel, Lang, TsKind, View } from "./useJsonSuite";
import { useVirtualRows } from "./useVirtualRows";

/** What the output is, for the history log: "JSON · 12 KB". The content itself is never logged. */
const describeOut = (out: { text: string; ext: string }) =>
  `${out.ext.replace(/^\.(min\.)?/, "").toUpperCase()} · ${fmtBytes(byteLength(out.text))}`;

function Tab({ active, onClick, label, icon }: { active: boolean; onClick: () => void; label: string; icon: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "-mb-px flex cursor-pointer items-center gap-[7px] border-x-0 border-b-2 border-t-0 bg-transparent px-3 text-[13px]",
        active
          ? "border-b-(--fs-primary) font-semibold text-(--fs-text)"
          : "border-b-transparent font-medium text-(--fs-muted)",
      )}
    >
      {icon}
      <span className="hidden @min-[560px]:inline">{label}</span>
    </button>
  );
}

const Caret = ({ visible, folded, onClick, h }: { visible: boolean; folded: boolean; onClick?: () => void; h: number }) => (
  <span
    onClick={visible ? onClick : undefined}
    aria-hidden="true"
    className="flex w-4 cursor-pointer items-center justify-center text-(--fs-muted-2) transition-transform duration-150"
    style={{ height: h, visibility: visible ? "visible" : "hidden", transform: folded ? "rotate(-90deg)" : "none" }}
  >
    <IconChevronDown />
  </span>
);

// Fixed row heights let long documents render only the rows on screen.
const CODE_ROW = 22;
const CODE_PAD = 12;
const TREE_ROW = 30;
const TREE_PAD = 8;
const CHAR_W = 7.8;

function CodeView({ m, scrollRef }: { m: JsonSuiteModel; scrollRef: React.RefObject<HTMLDivElement | null> }) {
  const lines = m.code.lines;
  // A minified document is one wrapped line of unknown height, so it is rendered as is.
  const virtual = !m.minified && lines.length > 1;
  const rows = useVirtualRows(scrollRef, lines.length, CODE_ROW, CODE_PAD);
  const start = virtual ? rows.start : 0;
  const end = virtual ? rows.end : lines.length;
  const maxLen = useMemo(() => lines.reduce((a, l) => Math.max(a, l.text.length + (l.folded ? 14 : 0)), 0), [lines]);

  return (
    <div
      className="py-3 font-mono text-[13px] leading-[22px] [tab-size:2]"
      style={{
        minWidth: m.minified ? undefined : 64 + 28 + Math.ceil(maxLen * CHAR_W),
        paddingTop: virtual ? CODE_PAD + start * CODE_ROW : undefined,
        paddingBottom: virtual ? CODE_PAD + (lines.length - end) * CODE_ROW : undefined,
      }}
    >
      {lines.slice(start, end).map((l) => (
        <div key={l.n} className="flex min-h-[22px]" style={{ background: l.changed ? "var(--fs-changed-bg)" : "transparent" }}>
          <div
            className="sticky left-0 z-[1] flex w-16 shrink-0 select-none items-start justify-end gap-[2px] pr-1 text-[12px] text-(--fs-faint)"
            style={{
              background: l.changed ? "var(--fs-changed-gutter)" : "var(--fs-card)",
              boxShadow: l.changed ? "inset 3px 0 0 var(--fs-changed-bar)" : "none",
            }}
          >
            <span>{l.n}</span>
            <Caret visible={l.foldable} folded={l.folded} h={22} onClick={() => m.toggleFold(l.n - 1)} />
          </div>
          <div
            className={m.minified ? "max-w-full whitespace-pre-wrap break-all pl-2 pr-5" : "whitespace-pre pl-2 pr-5"}
          >
            {tokenizeLine(l.kind, l.text, l.n - 1).map((t, j) => (
              // oxlint-disable-next-line react/no-array-index-key -- tokens are positional
              <span key={j} className="rounded-[4px]" style={{ color: t.c }}>
                {t.t}
              </span>
            ))}
            {l.folded && (
              <>
                <span className="rounded-[4px]" style={{ color: "var(--fs-muted)", background: "var(--fs-fold-chip)" }}>
                  {` ${l.foldedCount} satır `}
                </span>
                {tokenizeLine("json", l.endText).map((t, j) => (
                  // oxlint-disable-next-line react/no-array-index-key -- tokens are positional
                  <span key={j} className="rounded-[4px]" style={{ color: t.c }}>
                    {t.t}
                  </span>
                ))}
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function TreeView({ m, scrollRef }: { m: JsonSuiteModel; scrollRef: React.RefObject<HTMLDivElement | null> }) {
  const [hover, setHover] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const all = m.tree.rows;
  const rows = useVirtualRows(scrollRef, all.length, TREE_ROW, TREE_PAD);

  return (
    <div
      onMouseLeave={() => setHover(null)}
      className="font-mono text-[13px]"
      style={{
        paddingTop: TREE_PAD + rows.start * TREE_ROW,
        paddingBottom: TREE_PAD + (all.length - rows.end) * TREE_ROW,
      }}
    >
      {all.slice(rows.start, rows.end).map((r) => {
        const hovered = hover === r.path;
        return (
          <div
            key={r.path}
            onMouseEnter={() => setHover(r.path)}
            className="flex h-[30px] items-center gap-[6px] pr-3"
            style={{ paddingLeft: r.padL, background: hovered ? "var(--fs-tree-hover)" : "transparent" }}
          >
            <Caret visible={r.foldable} folded={r.folded} h={30} onClick={() => m.toggleTree(r.path)} />
            <span className="whitespace-nowrap" style={{ color: r.isIndex ? SYN.pun : SYN.key }}>
              {r.keyText}
            </span>
            <span className="text-(--fs-faint-2)">:</span>
            <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap" style={{ color: r.valColor }}>
              {r.valText}
            </span>
            {r.isImg && (
              <div
                className="size-5 shrink-0 rounded-[5px] border border-(--fs-border) bg-cover bg-center"
                style={{ backgroundImage: `url("${r.href}")` }}
              />
            )}
            {r.isUrl && (
              <a
                href={r.href}
                target="_blank"
                rel="noopener noreferrer"
                title="Yeni sekmede aç"
                className="flex shrink-0 text-(--fs-muted-2) hover:text-(--fs-primary)"
              >
                <IconExternal />
              </a>
            )}
            <div className="flex-1" />
            {hovered ? (
              <button
                type="button"
                title="JSONPath kopyala"
                onClick={() => {
                  void copyToClipboard(r.path).then((done) => {
                    setCopied(done ? r.path : `!${r.path}`);
                    if (timer.current) clearTimeout(timer.current);
                    timer.current = setTimeout(() => setCopied(null), 1300);
                  });
                }}
                className="flex h-[22px] max-w-[260px] cursor-pointer items-center gap-[5px] overflow-hidden text-ellipsis whitespace-nowrap rounded-[6px] border border-(--fs-accent-border-2) bg-(--fs-accent-bg-2) px-2 font-mono text-[11.5px] text-(--fs-accent-text)"
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="9" width="11" height="11" rx="2" />
                  <path d="M5 15V5a2 2 0 0 1 2-2h8" />
                </svg>
                {copied === r.path ? "Kopyalandı" : copied === `!${r.path}` ? "Kopyalanamadı" : r.path}
              </button>
            ) : (
              <span className="text-[11px] text-(--fs-faint-2)">{r.typeLabel}</span>
            )}
          </div>
        );
      })}
      {m.q && m.tree.rows.length === 0 && (
        <div className="p-8 text-center font-sans text-[13px] text-(--fs-muted-2)">
          &quot;{m.treeQuery}&quot; için eşleşme yok
        </div>
      )}
    </div>
  );
}

const cellText = (x: unknown) =>
  x === undefined
    ? "—"
    : x === null
      ? "null"
      : typeof x === "object"
        ? Array.isArray(x)
          ? `[ ${x.length} ]`
          : `{ ${Object.keys(x).length} }`
        : String(x);
const cellColor = (x: unknown) =>
  x === undefined
    ? "var(--fs-faint-3)"
    : x === null
      ? SYN.nul
      : typeof x === "object"
        ? "var(--fs-faint)"
        : typeof x === "string"
          ? SYN.str
          : typeof x === "number"
            ? SYN.num
            : SYN.bool;

function TableView({ m }: { m: JsonSuiteModel }) {
  const table = m.table!;
  const cols = table.cols.slice(0, 14);
  const widths = cols.map(
    (k) =>
      Math.min(
        280,
        Math.max(90, Math.max(k.length, ...table.rows.slice(0, 200).map((r) => cellText(r[k]).length)) * 7.4 + 26),
      ) + "px",
  );
  return (
    <div className="min-w-max text-[12.5px]">
      <div className="sticky top-0 z-[1] flex border-b border-(--fs-divider) bg-(--fs-subtle)">
        <div className="w-12 shrink-0 px-3 py-2 text-right font-mono text-[11.5px] text-(--fs-faint)">#</div>
        {cols.map((k, i) => (
          <div
            key={k}
            style={{ width: widths[i], color: SYN.key }}
            className="overflow-hidden text-ellipsis whitespace-nowrap px-3 py-2 font-mono font-semibold"
          >
            {k}
          </div>
        ))}
      </div>
      {table.rows.slice(0, 500).map((r, ri) => (
        // oxlint-disable-next-line react/no-array-index-key -- rows have no stable id
        <div key={ri} className="flex border-b border-(--fs-divider-soft) hover:bg-(--fs-row-hover)">
          <div className="w-12 shrink-0 px-3 py-2 text-right font-mono text-[11.5px] text-(--fs-faint-2)">{ri}</div>
          {cols.map((k, i) => (
            <div
              key={k}
              title={cellText(r[k])}
              style={{ width: widths[i], color: cellColor(r[k]) }}
              className="overflow-hidden text-ellipsis whitespace-nowrap px-3 py-2 font-mono"
            >
              {cellText(r[k])}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function TypesView({ m }: { m: JsonSuiteModel }) {
  return (
    <div className="min-w-max py-3 font-mono text-[13px] leading-[22px]">
      {m.tsLines.map((tokens, i) => (
        // oxlint-disable-next-line react/no-array-index-key -- line numbers are positional
        <div key={i} className="flex h-[22px]">
          <div className="sticky left-0 w-16 shrink-0 select-none bg-(--fs-card) pr-[22px] text-right text-[12px] text-(--fs-faint)">
            {i + 1}
          </div>
          <div className="whitespace-pre pl-2 pr-5">
            {tokens.map((t, j) => (
              // oxlint-disable-next-line react/no-array-index-key -- tokens are positional
              <span key={j} style={{ color: t.c }}>
                {t.t}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function ErrorView({ m }: { m: JsonSuiteModel }) {
  const err = m.err!;
  const excerpt: { n: number | ""; text: string; isErr: boolean; caret?: boolean }[] = [];
  for (let n = Math.max(1, err.line - 1); n <= Math.min(m.inputLines.length, err.line + 1); n++) {
    const isErr = n === err.line;
    excerpt.push({ n, text: m.inputLines[n - 1] || " ", isErr });
    if (isErr) excerpt.push({ n: "", text: " ".repeat(Math.max(0, err.col - 1)) + "^", isErr: true, caret: true });
  }
  return (
    <div className="fs-fade flex flex-col gap-[14px] p-[18px]">
      <div className="overflow-hidden rounded-[12px] border border-(--fs-err-border) bg-(--fs-err-card)">
        <div className="flex gap-[10px] px-4 py-[14px]">
          <div className="mt-px shrink-0 text-(--fs-err-dot)">
            <IconAlertCircle size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-semibold text-(--fs-err-strong)">
              Geçersiz JSON — Satır {err.line}, Sütun {err.col}
            </div>
            <div className="mt-[2px] text-[13px] text-(--fs-err-text)">{err.reason}</div>
          </div>
          <button
            type="button"
            onClick={m.goToError}
            className="h-7 cursor-pointer whitespace-nowrap rounded-[7px] border border-(--fs-err-border-2) bg-(--fs-card) px-[10px] text-[12.5px] font-medium text-(--fs-err-text) hover:bg-(--fs-err-bg)"
          >
            Satıra git
          </button>
        </div>
        <div className="overflow-x-auto border-t border-(--fs-err-border) bg-(--fs-card) py-2 font-mono text-[12.5px] leading-[21px]">
          {excerpt.map((x, i) => (
            <div
              // oxlint-disable-next-line react/no-array-index-key -- excerpt lines are positional
              key={i}
              className="flex whitespace-pre"
              style={{
                background: x.isErr ? "var(--fs-err-bg)" : "transparent",
                color: x.caret ? "var(--fs-err-dot)" : x.isErr ? "var(--fs-err-strong)" : "var(--fs-muted)",
              }}
            >
              <span className="w-11 shrink-0 pr-3 text-right text-(--fs-faint-2)">{x.n}</span>
              <span>{x.text}</span>
            </div>
          ))}
        </div>
      </div>

      {m.issues.length > 0 ? (
        <div className="rounded-[12px] border border-(--fs-warn-border) bg-(--fs-warn-card) px-4 py-[14px]">
          <div className="flex items-center gap-2 text-[13.5px] font-semibold text-(--fs-warn-title)">
            <IconSparkleSingle />
            {m.issueTotal} sorun otomatik onarılabilir
          </div>
          <div className="mb-[14px] ml-6 mt-[10px] flex flex-col gap-[6px]">
            {m.issues.map((i) => (
              <div key={i.label} className="flex items-center gap-2 text-[13px] text-(--fs-warn-text)">
                <span className="min-w-[22px] rounded-[5px] bg-(--fs-warn-chip) px-[5px] py-px text-center font-mono text-[11.5px] font-semibold">
                  {i.n}
                </span>
                {i.label}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={m.repair}
            className="ml-6 flex h-[34px] cursor-pointer items-center gap-2 rounded-[8px] border-none bg-(--fs-strong-btn) px-[14px] text-[13px] font-semibold text-(--fs-on-strong) hover:bg-(--fs-strong-btn-hover)"
          >
            <IconSparkleSingle size={14} />
            Hemen Onar
          </button>
        </div>
      ) : (
        <div className="px-1 text-[12.5px] text-(--fs-muted-2)">
          Otomatik onarılabilir bir kalıp bulunamadı — işaretli satırı elle düzeltin.
        </div>
      )}
    </div>
  );
}

export function OutputPanel({
  m,
  height,
  focused,
  onFocus,
}: {
  m: JsonSuiteModel;
  height: string;
  focused: boolean;
  onFocus: () => void;
}) {
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const { ok, view } = m;

  // CSV/table views of data that has no table produce an empty document: nothing to copy or save.
  const hasOutput = !!m.out && m.out.text !== "";

  const copyOut = async () => {
    if (!m.out || !hasOutput) return;
    const done = await copyToClipboard(m.out.text);
    if (done) m.logOutput(`Kopyalandı: ${describeOut(m.out)}`);
    setCopied(done ? "ok" : "fail");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), 1400);
  };

  const download = () => {
    if (!m.out || !hasOutput) return;
    const blob = new Blob([m.out.text], {
      type: m.out.ext === ".json" || m.out.ext === ".min.json" ? "application/json" : "text/plain",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "toolstash" + m.out.ext;
    a.click();
    m.logOutput(`İndirildi: toolstash${m.out.ext} · ${describeOut(m.out)}`);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const showHlToggle = ok && m.activeSteps > 0 && view === "code" && m.lang === "json" && !m.minified;
  const showFold = ok && ((view === "code" && m.lang === "json" && !m.minified) || (view === "tree" && !m.q));
  const stepNote = m.activeSteps ? ` · ${m.activeSteps} dönüşüm` : "";

  let footLeft = "";
  let footRight = "";
  if (ok) {
    if (view === "code" && m.lang === "yaml") {
      footLeft = `YAML · ${m.code.lines.length} satır${stepNote}`;
      footRight = fmtBytes(byteLength(m.code.text));
    } else if (view === "code" && m.lang === "csv") {
      footLeft = m.table ? `CSV · ${m.table.rows.length} satır · ${m.table.cols.length} sütun${stepNote}` : "CSV · veri yok";
      footRight = m.table ? m.table.path : "";
    } else if (view === "code") {
      const indentLabel = m.indent === "tab" ? "Tab" : `${m.indent} boşluk`;
      footLeft =
        (m.minified ? "Sıkıştırılmış · tek satır" : `Girintili · ${indentLabel} · ${m.code.text.split("\n").length} satır`) +
        stepNote;
      footRight =
        !m.minified && m.hlOn && m.code.changed ? `${m.code.changed} satır değişti` : fmtBytes(byteLength(m.code.text));
    } else if (view === "tree") {
      footLeft = `${m.tree.rows.length} düğüm${stepNote}`;
      footRight = "Satırın üzerine gelin → JSONPath";
    } else if (view === "table") {
      footLeft = m.table ? `${m.table.rows.length} satır · ${m.table.cols.length} sütun${stepNote}` : "Tablo verisi yok";
      const cut = m.table && (m.table.rows.length > 500 || m.table.cols.length > 14);
      footRight = !m.table
        ? ""
        : cut
          ? `İlk ${Math.min(500, m.table.rows.length)} satır · ${Math.min(14, m.table.cols.length)} sütun gösteriliyor — CSV hepsini içerir`
          : "CSV olarak indirilir";
    } else {
      footLeft = `${(m.tsText.match(/\b(interface|type|struct|const)\s/g) || []).length} tanım · ${m.tsKind}`;
      footRight = `${m.tsLines.length} satır`;
    }
  } else if (m.err) {
    footLeft = `Satır ${m.err.line}, Sütun ${m.err.col}`;
    footRight = m.issueTotal ? `${m.issueTotal} onarılabilir sorun` : "";
  } else footLeft = "Giriş bekleniyor";

  const tabs: { v: View; label: string; icon: React.ReactNode }[] = [
    { v: "code", label: "Kod", icon: <IconCode /> },
    { v: "tree", label: "Ağaç", icon: <IconTree /> },
    { v: "table", label: "Tablo", icon: <IconTable /> },
    {
      v: "ts",
      label: "Tipler",
      icon: (
        <span className="rounded-[3px] border-[1.5px] border-current px-[2px] font-mono text-[9.5px] font-bold leading-[12px]">
          TS
        </span>
      ),
    },
  ];

  const iconBtnSm =
    "flex size-7 cursor-pointer items-center justify-center rounded-[7px] border-none bg-transparent text-(--fs-muted) hover:bg-(--fs-chip)";

  return (
    <section
      style={{ height }}
      className="order-3 flex min-w-0 flex-[1_1_380px] flex-col overflow-hidden rounded-[14px] border border-(--fs-border) bg-(--fs-card) shadow-(--fs-shadow-card)"
    >
      <div className="@container flex h-[50px] shrink-0 items-stretch gap-2 border-b border-(--fs-divider) pl-[6px] pr-[10px]">
        <div role="tablist" className="flex items-stretch">
          {tabs.map((t) => (
            <Tab key={t.v} active={view === t.v} onClick={() => m.setView(t.v)} label={t.label} icon={t.icon} />
          ))}
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-[6px]">
          {ok && m.active > 0 && m.target === "out" && (
            <button
              type="button"
              title="Dönüştürülmüş çıktıyı girişe yazar ve adımları sıfırlar"
              aria-label="Girişe uygula"
              onClick={m.writeBack}
              className="flex h-[30px] cursor-pointer items-center gap-[6px] whitespace-nowrap rounded-[8px] border border-(--fs-border) bg-(--fs-card) px-[10px] text-[13px] font-medium text-(--fs-text-2) hover:border-(--fs-accent-border) hover:text-(--fs-accent-text)"
            >
              <IconArrowLeft />
              <span className="hidden @min-[760px]:inline">Girişe uygula</span>
            </button>
          )}
          <button
            type="button"
            title={m.out ? `toolstash${m.out.ext} olarak indir` : "İndir"}
            aria-label="İndir"
            onClick={download}
            className={cn(
              "flex size-[30px] items-center justify-center rounded-[8px] border border-(--fs-border) bg-(--fs-card) text-(--fs-text-2)",
              hasOutput ? "cursor-pointer" : "cursor-default opacity-45",
            )}
          >
            <IconDownload />
          </button>
          <button
            type="button"
            onClick={() => void copyOut()}
            className={cn(
              "flex h-[30px] items-center gap-[6px] whitespace-nowrap rounded-[8px] border-none px-3 text-[13px] font-semibold text-white transition-[background] duration-150",
              hasOutput ? "cursor-pointer" : "cursor-default opacity-45",
            )}
            style={{
              background: copied === "ok" ? "var(--fs-ok-dot)" : copied === "fail" ? "var(--fs-err-dot)" : "var(--fs-primary)",
              color: copied ? "#fff" : "var(--fs-on-primary)",
            }}
          >
            <IconCopy />
            {copied === "ok" ? "Kopyalandı" : copied === "fail" ? "Kopyalanamadı" : "Kopyala"}
          </button>
          <FocusBtn focused={focused} label="Çıktı" onClick={onFocus} />
        </div>
      </div>

      <div className="flex h-11 shrink-0 items-center gap-[10px] overflow-x-auto whitespace-nowrap border-b border-(--fs-divider) bg-(--fs-subtle) pl-[14px] pr-[10px]">
        {view === "code" && (
          <>
            <Seg<Lang>
              mono
              value={m.lang}
              onChange={m.setLang}
              options={[
                { label: "JSON", value: "json" },
                { label: "YAML", value: "yaml" },
                { label: "CSV", value: "csv" },
              ]}
            />
            {m.lang === "json" && (
              <>
                <Seg
                  value={m.format}
                  onChange={m.setFormat}
                  options={[
                    { label: "Girintili", value: "pretty", title: "Okunabilir biçim" },
                    { label: "Sıkıştır", value: "minify", title: "Tüm boşlukları kaldır" },
                  ]}
                />
                <div
                  className="flex items-center gap-2"
                  style={{ opacity: m.minified ? 0.4 : 1, pointerEvents: m.minified ? "none" : "auto" }}
                >
                  <span className="text-[12px] text-(--fs-muted-2)">Girinti</span>
                  <Seg<Indent>
                    mono
                    value={m.indent}
                    onChange={m.setIndent}
                    options={[
                      { label: "2", value: 2 },
                      { label: "4", value: 4 },
                      { label: "Tab", value: "tab" },
                    ]}
                  />
                </div>
              </>
            )}
          </>
        )}
        {view === "table" && (
          <div className="flex items-center gap-2 text-[12.5px] text-(--fs-muted)">
            <span>Kaynak dizi</span>
            <span className="rounded-[6px] bg-(--fs-accent-bg) px-2 py-[2px] font-mono text-[12px] text-(--fs-accent-text)">
              {m.table ? m.table.path : "—"}
            </span>
          </div>
        )}
        {view === "tree" && (
          <div className="flex h-[30px] max-w-[320px] flex-1 items-center gap-2 rounded-[8px] border border-(--fs-border) bg-(--fs-card) px-[10px] text-(--fs-muted-2)">
            <IconSearch />
            <input
              value={m.treeQuery}
              onChange={(e) => m.setTreeQuery(e.target.value)}
              placeholder="Anahtar veya değer ara…"
              aria-label="Ağaçta ara"
              className="min-w-0 flex-1 border-none bg-transparent text-[13px] text-(--fs-text) outline-none"
            />
            {m.treeQuery && <span className="text-[11.5px] text-(--fs-muted-2)">{m.tree.rows.length} eşleşme</span>}
          </div>
        )}
        {view === "ts" && (
          <>
            <Seg<TsKind>
              mono
              value={m.tsKind}
              onChange={m.setTsKind}
              options={[
                { label: "TS interface", value: "interface" },
                { label: "TS type", value: "type" },
                { label: "Zod", value: "zod" },
                { label: "Go", value: "go" },
              ]}
            />
            {m.tsKind !== "go" && (
              <button
                type="button"
                aria-pressed={m.tsExport}
                onClick={() => m.setTsExport(!m.tsExport)}
                className="flex cursor-pointer items-center gap-2 border-none bg-transparent font-mono text-[12.5px] text-(--fs-text-2)"
              >
                <Switch on={m.tsExport} />
                export
              </button>
            )}
            <div className="flex items-center gap-[6px]">
              <span className="text-[12px] text-(--fs-muted-2)">Kök adı</span>
              <input
                value={m.tsRoot}
                onChange={(e) => m.setTsRoot(e.target.value)}
                aria-label="Kök tip adı"
                className="h-7 w-24 rounded-[7px] border border-(--fs-border) bg-(--fs-card) px-2 font-mono text-[12.5px] text-(--fs-syn-key) outline-none"
              />
            </div>
          </>
        )}
        <div className="flex-1" />
        {showHlToggle && (
          <button
            type="button"
            title="Dönüşümlerin değiştirdiği satırları işaretle"
            aria-pressed={m.highlight}
            onClick={() => m.setHighlight(!m.highlight)}
            className="flex cursor-pointer items-center gap-2 whitespace-nowrap border-none bg-transparent text-[12.5px] text-(--fs-text-2)"
          >
            <Switch on={m.highlight} color="#10B981" />
            Farkları vurgula
          </button>
        )}
        {showFold && (
          <div className="flex gap-[2px]">
            <button type="button" title="Tümünü genişlet" aria-label="Tümünü genişlet" onClick={m.expandAll} className={iconBtnSm}>
              <IconExpandAll />
            </button>
            <button type="button" title="Tümünü daralt" aria-label="Tümünü daralt" onClick={m.collapseAll} className={iconBtnSm}>
              <IconCollapseAll />
            </button>
          </div>
        )}
      </div>

      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-auto">
        {m.isEmpty && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[6px] text-(--fs-faint)">
            <div className="text-[13.5px] font-medium text-(--fs-muted)">Çıktı burada görünecek</div>
            <div className="text-[12.5px]">Soldaki alana geçerli bir JSON girin.</div>
          </div>
        )}
        {m.err && <ErrorView m={m} />}
        {ok && view === "code" && <CodeView m={m} scrollRef={scrollRef} />}
        {ok && view === "tree" && <TreeView m={m} scrollRef={scrollRef} />}
        {ok && view === "table" && m.table && <TableView m={m} />}
        {ok && view === "table" && !m.table && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[6px] p-6 text-center">
            <div className="text-[13.5px] font-medium text-(--fs-muted)">Tablo için nesne dizisi gerekli</div>
            <div className="max-w-[300px] text-[12.5px] leading-normal text-(--fs-faint)">
              Çıktıda bir nesne dizisi bulunamadı. Bir &quot;Sorgu&quot; adımıyla dizi seçmeyi deneyin.
            </div>
          </div>
        )}
        {ok && view === "ts" && <TypesView m={m} />}
      </div>

      <div className="flex h-8 shrink-0 items-center gap-[14px] overflow-hidden whitespace-nowrap border-t border-(--fs-divider) px-[14px] font-mono text-[11.5px] text-(--fs-muted-2)">
        <span className="shrink-0">{footLeft}</span>
        <div className="flex-1" />
        <span className="min-w-0 truncate" title={footRight}>
          {footRight}
        </span>
      </div>
    </section>
  );
}
