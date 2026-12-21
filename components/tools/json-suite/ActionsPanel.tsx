"use client";

import type { CSSProperties, ReactNode } from "react";
import { TX, type StepId, type Target } from "@/lib/jsonSuite";
import { cn } from "@/lib/utils";
import {
  IconCheckSmall,
  IconFilter,
  IconLayMid,
  IconLayTop,
  IconLines,
  IconReset,
  IconSparkle,
} from "./icons";
import { Eyebrow, Seg, btnBase, toolBtn } from "./primitives";
import type { JsonSuiteModel } from "./useJsonSuite";

interface ChipProps {
  label: string;
  desc: string;
  on: boolean;
  radio?: boolean;
  ok: boolean;
  effect?: string;
  error?: string;
  /** Full-width row (the narrow side column) instead of an inline chip. */
  stack?: boolean;
  onClick: () => void;
}

function ActionChip({ label, desc, on, radio, ok, effect, error, stack, onClick }: ChipProps) {
  const bad = on && ok && !!error;
  const shown = on && ok ? error || effect || "" : "";
  return (
    <button
      type="button"
      title={desc}
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "flex h-[30px] items-center gap-[7px] whitespace-nowrap rounded-[8px] border pl-2 pr-[10px] text-[12.5px] transition-[background,border-color] duration-[120ms]",
        stack && "w-full",
        bad
          ? "border-(--fs-err-border-3) bg-(--fs-err-card)"
          : on
            ? "border-(--fs-accent-border) bg-(--fs-accent-bg)"
            : "border-(--fs-border) bg-(--fs-card)",
        on ? "font-semibold text-(--fs-accent-text-2)" : "font-medium text-(--fs-text-2)",
        ok ? "cursor-pointer" : "cursor-not-allowed opacity-50",
      )}
    >
      <span
        className="box-border flex size-[14px] shrink-0 items-center justify-center"
        style={{
          borderRadius: radio ? 7 : 4,
          background: on ? "var(--fs-primary)" : "var(--fs-card)",
          border: `1.5px solid ${on ? "var(--fs-primary)" : "var(--fs-faint-3)"}`,
          color: on ? "var(--fs-on-primary)" : "transparent",
        }}
      >
        <IconCheckSmall />
      </span>
      {label}
      {shown && (
        <span
          className={cn(
            "whitespace-nowrap rounded-[5px] px-[5px] py-px font-mono text-[10.5px] font-semibold",
            stack && "ml-auto",
            bad ? "bg-(--fs-err-bg) text-(--fs-err-text)" : "bg-(--fs-ok-bg-2) text-(--fs-ok-text)",
          )}
        >
          {shown}
        </span>
      )}
    </button>
  );
}

function ParamField({
  label,
  value,
  placeholder,
  onChange,
  onCommit,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (v: string) => void;
  onCommit: () => void;
}) {
  return (
    <label className="flex h-[30px] items-center overflow-hidden rounded-[8px] border border-(--fs-accent-border-2) bg-(--fs-param-bg)">
      <span className="flex h-full items-center whitespace-nowrap border-r border-(--fs-accent-border-2) bg-(--fs-accent-bg) px-2 text-[11.5px] font-semibold text-(--fs-accent-text)">
        {label}
      </span>
      <input
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onCommit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        className="size-full w-24 min-w-0 flex-1 border-none bg-transparent px-2 font-mono text-[12px] text-(--fs-text) outline-none"
      />
    </label>
  );
}

function Group({ mid, children }: { mid: boolean; children: ReactNode }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2",
        mid
          ? "shrink-0 border-b border-(--fs-divider) px-[14px] py-3"
          : "max-w-[380px] flex-[0_1_auto] border-r border-(--fs-divider) px-4 pb-3 pt-[10px]",
      )}
    >
      {children}
    </div>
  );
}

export function ActionsPanel({ m, height }: { m: JsonSuiteModel; height: string }) {
  const mid = m.layout !== "top";
  const { tx, ok } = m;
  const info: Partial<Record<StepId, { effect?: string; error?: string }>> = {};
  m.steps.forEach((s) => {
    info[s.id] = s;
  });

  const chip = (id: StepId, label: string, on: boolean, onClick: () => void, desc: string, radio?: boolean) => (
    <ActionChip
      key={label}
      label={label}
      desc={desc}
      on={on}
      radio={radio}
      ok={ok}
      stack={mid}
      effect={info[id]?.effect}
      error={info[id]?.error}
      onClick={onClick}
    />
  );

  const layBtn = (active: boolean): string =>
    cn(
      "flex h-[26px] w-7 cursor-pointer items-center justify-center rounded-[7px] border-none",
      active
        ? "bg-(--fs-card) text-(--fs-accent-text) shadow-(--fs-shadow-lay)"
        : "bg-transparent text-(--fs-muted-2)",
    );

  const boxStyle: CSSProperties = mid ? { order: 2, flex: "0 0 auto", width: "max-content", height } : { order: 0, flex: "1 1 100%" };

  return (
    <section
      style={boxStyle}
      className="flex min-w-0 flex-col overflow-hidden rounded-[14px] border border-(--fs-border) bg-(--fs-card) shadow-(--fs-shadow-card)"
    >
      <div className="flex h-[50px] shrink-0 items-center gap-2 border-b border-(--fs-divider) pl-[14px] pr-2">
        <span className={cn("flex text-(--fs-accent-text)", mid && "hidden")}>
          <IconFilter />
        </span>
        <span className="text-[13.5px] font-semibold text-(--fs-text)">Aksiyonlar</span>
        {m.active > 0 && (
          <span
            title="Aktif aksiyon sayısı"
            className="whitespace-nowrap rounded-[5px] bg-(--fs-accent-bg) px-[6px] py-px text-[11px] font-semibold text-(--fs-accent-text)"
          >
            {m.active}
          </span>
        )}
        <div className="flex-1" />
        {m.active > 0 && (
          <button
            type="button"
            title="Tüm aksiyonları kapat"
            aria-label="Tüm aksiyonları kapat"
            onClick={m.resetTx}
            className="flex size-[26px] cursor-pointer items-center justify-center rounded-[7px] border-none bg-transparent text-(--fs-muted-2) hover:bg-(--fs-chip) hover:text-(--fs-text)"
          >
            <IconReset />
          </button>
        )}
        <div className="flex gap-[2px] rounded-[9px] bg-(--fs-hover) p-[2px]">
          <button type="button" title="Panellerin arasında göster" aria-label="Panellerin arasında göster" onClick={() => m.setLayout("middle")} className={layBtn(mid)}>
            <IconLayMid />
          </button>
          <button type="button" title="Panellerin üstünde göster" aria-label="Panellerin üstünde göster" onClick={() => m.setLayout("top")} className={layBtn(!mid)}>
            <IconLayTop />
          </button>
        </div>
      </div>

      <div className={mid ? "flex min-h-0 flex-1 flex-col overflow-y-auto" : "flex flex-wrap items-stretch"}>
        <Group mid={mid}>
          <Eyebrow>UYGULA</Eyebrow>
          <Seg<Target>
            mono
            stretch={!mid}
            vertical={mid}
            value={m.target}
            onChange={m.setTarget}
            options={[
              { label: "Giriş", value: "in" },
              { label: "Çıktı", value: "out" },
              { label: "İkisi", value: "both" },
            ]}
          />
          <div className={cn("text-pretty text-[12px] leading-[1.4] text-(--fs-muted-2)", mid && "[contain:inline-size]")}>
            {m.target === "in"
              ? "Soldaki giriş dönüşür; sağda ham hali görünür."
              : m.target === "both"
                ? "Aksiyonlar iki panele birden uygulanır."
                : "Giriş korunur; sonuç sağda görünür."}
          </div>
        </Group>

        <Group mid={mid}>
          <Eyebrow>SIRALA</Eyebrow>
          <div className={cn("flex gap-[6px]", mid ? "flex-col" : "flex-wrap")}>
            {chip("sort", "A → Z", tx.sort === "az", () => m.toggleTx("sort", "az"), TX.sortAZ.desc, true)}
            {chip("sort", "Z → A", tx.sort === "za", () => m.toggleTx("sort", "za"), TX.sortZA.desc, true)}
          </div>
        </Group>

        <Group mid={mid}>
          <Eyebrow>TEMİZLE</Eyebrow>
          <div className={cn("flex gap-[6px]", mid ? "flex-col" : "flex-wrap")}>
            {chip("empty", "Boşları sil", tx.empty, () => m.toggleTx("empty"), TX.empty.desc)}
            {chip("mask", "Maskele", tx.mask, () => m.toggleTx("mask"), TX.mask.desc)}
          </div>
          {tx.mask && (
            <ParamField
              label="Alanlar"
              value={tx.maskP}
              placeholder={TX.mask.placeholder}
              onChange={(v) => m.setTxParam("maskP", v)}
              onCommit={() => m.commitTxParam("maskP", "mask")}
            />
          )}
        </Group>

        <Group mid={mid}>
          <Eyebrow>YAPI</Eyebrow>
          <div className={cn("flex gap-[6px]", mid ? "flex-col" : "flex-wrap")}>
            {chip("flatten", "Düzleştir", tx.flat === "flatten", () => m.toggleTx("flat", "flatten"), TX.flatten.desc, true)}
            {chip("unflatten", "Geri aç", tx.flat === "unflatten", () => m.toggleTx("flat", "unflatten"), TX.unflatten.desc, true)}
            {chip("query", "Sorgu", tx.query, () => m.toggleTx("query"), TX.query.desc)}
          </div>
          {tx.query && (
            <ParamField
              label="Yol"
              value={tx.queryP}
              placeholder={TX.query.placeholder}
              onChange={(v) => m.setTxParam("queryP", v)}
              onCommit={() => m.commitTxParam("queryP", "query")}
            />
          )}
        </Group>

        <Group mid={mid}>
          <Eyebrow>GİRİŞ İŞLEMLERİ</Eyebrow>
          <div className={cn("flex gap-[6px]", mid ? "flex-col" : "flex-wrap")}>
            <button type="button" title="Girişi 2 boşlukla yeniden biçimlendir" onClick={m.formatSource} className={toolBtn(!ok)}>
              <IconLines />
              Biçimlendir
            </button>
            <button
              type="button"
              title={
                !m.err
                  ? "JSON zaten geçerli"
                  : m.canRepair
                    ? "Tek tırnak, tırnaksız anahtar, sondaki virgül, yorum ve eksik kapanışları onar"
                    : "Otomatik onarılamıyor — işaretli satırı elle düzeltin"
              }
              onClick={m.repair}
              className={cn(
                btnBase,
                m.canRepair
                  ? "cursor-pointer border border-(--fs-warn-btn-border) bg-(--fs-warn-btn-bg) font-semibold text-(--fs-warn-btn-text)"
                  : "cursor-default border border-(--fs-border) bg-(--fs-card) text-(--fs-text-2) opacity-45",
              )}
            >
              <IconSparkle />
              Tamir Et
              {m.canRepair && (
                <span className="rounded-[9px] bg-(--fs-warn-badge) px-[6px] text-[11px] font-bold leading-[17px] text-white">
                  {m.issueTotal}
                </span>
              )}
            </button>
          </div>
          <div className={cn("text-[12px] leading-[1.4] text-(--fs-muted-2)", mid && "[contain:inline-size]")}>Tek seferlik · girişi değiştirir</div>
        </Group>
      </div>
    </section>
  );
}
