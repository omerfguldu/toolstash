"use client";

import { useEffect, useRef, useState } from "react";
import { fmtBytes, relTime, tokenizeLine } from "@/lib/jsonSuite";
import { cn } from "@/lib/utils";
import {
  IconAlertCircle,
  IconBraces,
  IconCheckCircle,
  IconFilter,
  IconGlobe,
  IconTrash,
  IconRedo,
  IconUndo,
  IconUpload,
  IconX,
} from "./icons";
import { FocusBtn, StatusBadge, btnBase } from "./primitives";
import type { JsonSuiteModel } from "./useJsonSuite";
import { useVirtualRows } from "./useVirtualRows";

function UrlPopover({ m }: { m: JsonSuiteModel }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("https://dummyjson.com/products/1");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const run = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setError("");
    const e = await m.fetchUrl(url);
    setLoading(false);
    if (e) setError(e);
    else setOpen(false);
  };

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        title="Bir REST API'den JSON çek"
        aria-label="URL"
        onClick={() => {
          setOpen((o) => !o);
          setError("");
        }}
        className={cn(
          btnBase,
          "cursor-pointer border-none",
          open ? "bg-(--fs-accent-bg) text-(--fs-accent-text)" : "bg-transparent text-(--fs-text-2)",
        )}
      >
        <IconGlobe />
        <span className="hidden @min-[720px]:inline">URL</span>
      </button>
      {open && (
        <div className="fs-fade absolute right-0 top-[38px] z-20 w-[360px] max-w-[calc(100vw-48px)] rounded-[12px] border border-(--fs-border) bg-(--fs-card) p-[14px] shadow-(--fs-shadow-pop)">
          <div className="mb-1 text-[13px] font-semibold text-(--fs-text)">URL&apos;den JSON çek</div>
          <div className="mb-[10px] text-[12px] text-(--fs-muted-2)">GET isteği tarayıcınızdan gönderilir.</div>
          <div className="flex gap-[6px]">
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void run();
                if (e.key === "Escape") setOpen(false);
              }}
              placeholder="https://api.ornek.com/veri"
              aria-label="JSON URL"
              className="h-[34px] min-w-0 flex-1 rounded-[8px] border border-(--fs-border) bg-(--fs-subtle) px-[10px] font-mono text-[12px] text-(--fs-text) outline-none"
            />
            <button
              type="button"
              onClick={() => void run()}
              className="h-[34px] cursor-pointer rounded-[8px] border-none bg-(--fs-primary) px-[14px] text-[13px] font-semibold text-(--fs-on-primary) hover:bg-(--fs-primary-hover)"
            >
              {loading ? "Alınıyor…" : "Getir"}
            </button>
          </div>
          {error && <div className="mt-2 text-[12px] text-(--fs-err-text)">{error}</div>}
        </div>
      )}
    </div>
  );
}

export const dragHasFiles = (e: { dataTransfer: DataTransfer | null }) =>
  Array.from(e.dataTransfer?.types ?? []).includes("Files");

const LINE_H = 22;
const PAD = 12;
// JetBrains Mono at 13px: 0.6em advance. Used only to size the horizontal scroll area for off-screen lines.
const CHAR_W = 7.8;

export function InputPanel({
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
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const pickFile = () => fileRef.current?.click();

  const rows = useVirtualRows(scrollRef, m.inputLines.length, LINE_H, PAD);
  const visibleLines = m.inputLines.slice(rows.start, rows.end);
  const totalHeight = PAD * 2 + m.inputLines.length * LINE_H;
  const contentMinWidth = Math.ceil(m.maxLineLen * CHAR_W) + 32;

  const badge = m.isEmpty
    ? { tone: "idle" as const, text: "Bekleniyor" }
    : m.ok
      ? {
          tone: "ok" as const,
          text:
            m.format === "minify" && m.view === "code" && m.lang === "json" && m.stats && m.stats.saving > 0
              ? `Geçerli · −%${m.stats.saving}`
              : "Geçerli JSON",
        }
      : { tone: "err" as const, text: `Geçersiz · ${m.err!.line}:${m.err!.col}` };

  return (
    <section
      onDragOver={(e) => {
        // Only files are intercepted; dragging text inside the editor keeps the browser's own behaviour.
        if (!dragHasFiles(e)) return;
        e.preventDefault();
        if (!dragging) setDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setDragging(false);
      }}
      onDrop={(e) => {
        if (!dragHasFiles(e)) return;
        e.preventDefault();
        setDragging(false);
        m.readFile(e.dataTransfer.files?.[0]);
      }}
      style={{ height }}
      className="relative order-1 flex min-w-0 flex-[1_1_380px] flex-col overflow-hidden rounded-[14px] border border-(--fs-border) bg-(--fs-card) shadow-(--fs-shadow-card)"
    >
      <div className="@container flex h-[50px] shrink-0 items-center gap-2 border-b border-(--fs-divider) pl-4 pr-[10px]">
        <span className="text-[13.5px] font-semibold text-(--fs-text)">Giriş</span>
        <span className="hidden rounded-[5px] bg-(--fs-chip) px-[6px] py-[2px] font-mono text-[10.5px] font-semibold text-(--fs-muted) @min-[540px]:inline">
          JSON
        </span>
        <StatusBadge tone={badge.tone}>{badge.text}</StatusBadge>
        <div className="flex-1" />
        {m.backup && (
          <button
            type="button"
            title={`${m.backup.label} · ${relTime(m.backup.time)} — ${
              m.backup.undone ? "geri alınan hali yeniden uygular" : "girişi önceki haline döndürür"
            }`}
            aria-label={`${m.backup.undone ? "Yeniden uygula" : "Geri Al"} · ${m.backup.label}`}
            onClick={m.restoreBackup}
            className={cn(
              btnBase,
              "max-w-[250px] cursor-pointer border-none bg-transparent text-(--fs-primary) hover:bg-(--fs-accent-bg)",
            )}
          >
            {m.backup.undone ? <IconRedo /> : <IconUndo />}
            <span className="truncate">
              {m.backup.undone ? "Yeniden uygula" : "Geri Al"}
              <span className="hidden font-normal opacity-70 @min-[620px]:inline"> · {m.backup.label}</span>
            </span>
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json,text/plain"
          className="hidden"
          aria-label="JSON dosyası seç"
          onChange={(e) => {
            m.readFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          title="Yerel .json dosyası yükle — veya panele sürükleyip bırakın"
          aria-label="Dosya"
          onClick={pickFile}
          className={cn(btnBase, "cursor-pointer border-none bg-transparent text-(--fs-text-2) hover:bg-(--fs-chip)")}
        >
          <IconUpload />
          <span className="hidden @min-[720px]:inline">Dosya</span>
        </button>
        <UrlPopover m={m} />
        <div className="mx-[2px] h-[18px] w-px bg-(--fs-border)" />
        <button
          type="button"
          title="Girişi temizle"
          aria-label="Girişi temizle"
          onClick={m.clear}
          className="flex size-[30px] cursor-pointer items-center justify-center rounded-[8px] border-none bg-transparent text-(--fs-muted-2) hover:bg-(--fs-err-bg) hover:text-(--fs-err-dot)"
        >
          <IconTrash />
        </button>
        <FocusBtn focused={focused} label="Giriş" onClick={onFocus} />
      </div>

      {m.inX && (
        <div className="flex shrink-0 items-center gap-2 border-b border-(--fs-accent-border-3) bg-(--fs-accent-bg-2) py-[7px] pl-[14px] pr-[10px] text-[12.5px] text-(--fs-accent-text-2)">
          <IconFilter size={14} />
          <span className="min-w-0 flex-1 text-pretty">
            {m.active} aksiyon girişte uygulanıyor · düzenlerseniz kalıcı olur
          </span>
          <button
            type="button"
            onClick={() => m.setTarget("out")}
            className="h-[26px] cursor-pointer whitespace-nowrap rounded-[7px] border-none bg-transparent px-2 text-[12.5px] font-medium text-(--fs-accent-text) hover:bg-(--fs-accent-bg-3)"
          >
            Ham hali
          </button>
          <button
            type="button"
            title="Dönüştürülmüş hali kaynak olarak kaydeder, aksiyonları kapatır"
            onClick={m.writeBack}
            className="h-[26px] cursor-pointer whitespace-nowrap rounded-[7px] border-none bg-(--fs-primary) px-[10px] text-[12.5px] font-semibold text-(--fs-on-primary) hover:bg-(--fs-primary-hover)"
          >
            Kalıcı yap
          </button>
        </div>
      )}

      {m.notice && (
        <output
          className={cn(
            "fs-fade flex items-center gap-2 border-b py-2 pl-[14px] pr-3 text-[12.5px]",
            m.notice.kind === "err"
              ? "border-(--fs-err-border) bg-(--fs-err-bg) text-(--fs-err-strong)"
              : "border-(--fs-ok-notice-border) bg-(--fs-ok-notice-bg) text-(--fs-ok-notice-text)",
          )}
        >
          {m.notice.kind === "ok" ? <IconCheckCircle /> : <IconAlertCircle />}
          <span className="min-w-0 flex-1">{m.notice.text}</span>
          <button
            type="button"
            title="Kapat"
            aria-label="Bildirimi kapat"
            onClick={() => m.setNotice(null)}
            className="flex cursor-pointer border-none bg-transparent text-inherit opacity-60 hover:opacity-100"
          >
            <IconX />
          </button>
        </output>
      )}

      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-auto">
        <div className="flex min-h-full min-w-max font-mono text-[13px] leading-[22px]">
          <div className="sticky left-0 z-[2] w-[52px] shrink-0 select-none border-r border-(--fs-divider-soft) bg-(--fs-card) text-right">
            <div className="relative" style={{ height: totalHeight }}>
              <div className="absolute inset-x-0" style={{ top: PAD + rows.start * LINE_H }}>
                {visibleLines.map((_, k) => {
                  const n = rows.start + k + 1;
                  const isErr = m.err?.line === n;
                  return (
                    <div
                      key={n}
                      className="h-[22px] pr-3 text-[12px]"
                      style={{
                        color: isErr ? "var(--fs-err-dot)" : m.cursor.ln === n ? "var(--fs-text-2)" : "var(--fs-faint-2)",
                        background: isErr ? "var(--fs-err-line)" : "transparent",
                      }}
                    >
                      {n}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="relative min-w-0 flex-1" style={{ minWidth: contentMinWidth }}>
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 [tab-size:2]" style={{ top: PAD + rows.start * LINE_H }}>
              {visibleLines.map((line, k) => {
                const n = rows.start + k + 1;
                return (
                  <div
                    key={n}
                    className="h-[22px] whitespace-pre pl-3 pr-5"
                    style={{ background: m.err?.line === n ? "var(--fs-err-line)" : "transparent" }}
                  >
                    {tokenizeLine("json", line).map((t, j) => (
                      // oxlint-disable-next-line react/no-array-index-key -- tokens are positional
                      <span key={j} style={{ color: t.c }}>
                        {t.t}
                      </span>
                    ))}
                  </div>
                );
              })}
            </div>
            <textarea
              ref={m.taRef}
              value={m.input}
              onChange={(e) => m.onInput(e.target.value)}
              onSelect={(e) => m.onCursor(e.currentTarget)}
              spellCheck={false}
              wrap="off"
              aria-label="JSON girişi"
              className="absolute inset-0 size-full resize-none overflow-hidden whitespace-pre border-none bg-transparent py-3 pl-3 pr-5 font-mono text-[13px] leading-[22px] text-transparent caret-(--fs-text) outline-none [tab-size:2]"
            />
          </div>
        </div>

        {m.isEmpty && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="flex max-w-[320px] flex-col items-center gap-[10px] text-center">
              <div className="flex size-11 items-center justify-center rounded-[12px] bg-(--fs-chip) text-(--fs-muted-2)">
                <IconBraces />
              </div>
              <div className="text-[14px] font-semibold text-(--fs-text)">JSON yapıştırın veya dosya bırakın</div>
              <div className="text-[12.5px] leading-normal text-(--fs-muted-2)">
                ⌘V ile yapıştırın, bir .json dosyasını buraya sürükleyin ya da örnekle başlayın.
              </div>
              <div className="pointer-events-auto mt-1 flex gap-2">
                <button
                  type="button"
                  onClick={m.loadSample}
                  className="h-8 cursor-pointer rounded-[8px] border-none bg-(--fs-primary) px-3 text-[13px] font-semibold text-(--fs-on-primary) hover:bg-(--fs-primary-hover)"
                >
                  Örnek Yükle
                </button>
                <button
                  type="button"
                  onClick={pickFile}
                  className="h-8 cursor-pointer rounded-[8px] border border-(--fs-border) bg-(--fs-card) px-3 text-[13px] font-medium text-(--fs-text-2) hover:border-(--fs-border-hover)"
                >
                  Dosya Seç
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex h-8 shrink-0 items-center gap-[14px] overflow-hidden whitespace-nowrap border-t border-(--fs-divider) px-[14px] font-mono text-[11.5px] text-(--fs-muted-2)">
        <span>
          Sat {m.cursor.ln}, Süt {m.cursor.col}
        </span>
        <span>
          {m.inputLines.length} satır · {fmtBytes(m.origBytes)}
        </span>
        <div className="flex-1" />
        <span>UTF-8</span>
      </div>

      {dragging && (
        <div className="pointer-events-none absolute inset-2 z-10 flex flex-col items-center justify-center gap-2 rounded-[10px] border-2 border-dashed border-(--fs-drop-border) bg-(--fs-drop-bg) text-(--fs-accent-text)">
          <IconUpload size={26} />
          <div className="text-[14px] font-semibold">Dosyayı bırakın</div>
          <div className="text-[12px] opacity-80">.json veya düz metin</div>
        </div>
      )}
    </section>
  );
}
