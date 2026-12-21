"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { IconArrowRight, IconBars, IconChevronDown, IconSchema } from "./icons";
import { Eyebrow, btnBase } from "./primitives";
import type { JsonSuiteModel } from "./useJsonSuite";

export function StatsSection({ m, onOpenSchema }: { m: JsonSuiteModel; onOpenSchema: () => void }) {
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const st = m.stats;
  const open = analyticsOpen && !!st;

  return (
    <section className="mt-[14px] overflow-hidden rounded-[14px] border border-(--fs-border) bg-(--fs-card) shadow-(--fs-shadow-card)">
      <div className="flex min-h-[54px] flex-wrap items-center gap-x-[22px] gap-y-2 py-[10px] pl-[18px] pr-3">
        {st ? (
          <>
            <div className="flex items-center gap-2 text-[13px]">
              <span className="text-(--fs-muted-2)">Boyut</span>
              <span className="font-mono text-[12.5px] font-semibold text-(--fs-text)">{st.orig}</span>
              <IconArrowRight size={12} className="text-(--fs-faint)" />
              <span className="font-mono text-[12.5px] font-semibold text-(--fs-text)">{st.min}</span>
              <span className="rounded-[5px] bg-(--fs-ok-bg) px-[6px] py-[2px] text-[11.5px] font-semibold text-(--fs-ok-text)">
                {st.savingLabel}
              </span>
            </div>
            <div className="h-[18px] w-px bg-(--fs-divider)" />
            <div className="flex items-center gap-[18px] text-[13px] text-(--fs-muted-2)">
              <span>
                <b className="font-semibold text-(--fs-text)">{st.keys}</b> anahtar
              </span>
              <span>
                <b className="font-semibold text-(--fs-text)">{st.depth}</b> seviye derinlik
              </span>
              <span>
                <b className="font-semibold text-(--fs-text)">{st.items}</b> dizi öğesi
              </span>
            </div>
            <div title="Tip dağılımı" className="flex h-[6px] w-[120px] gap-px overflow-hidden rounded-[3px] bg-(--fs-chip)">
              {st.segs.map((g) => (
                <div key={g.label} style={{ width: g.width, background: g.color }} />
              ))}
            </div>
          </>
        ) : (
          <div className="text-[13px] text-(--fs-muted-2)">Analiz için geçerli bir JSON gerekli.</div>
        )}
        <div className="flex-1" />
        <div className="flex gap-[6px]">
          <button
            type="button"
            onClick={() => st && onOpenSchema()}
            className={cn(
              btnBase,
              "border border-(--fs-border) bg-(--fs-card) text-(--fs-text-2)",
              st ? "cursor-pointer" : "cursor-default opacity-45",
            )}
          >
            <IconSchema />
            Schema Üret
          </button>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => st && setAnalyticsOpen((o) => !o)}
            className={cn(
              btnBase,
              "border font-semibold",
              open
                ? "border-(--fs-accent-border) bg-(--fs-accent-bg) text-(--fs-accent-text)"
                : "border-(--fs-border) bg-(--fs-card) text-(--fs-text-2)",
              st ? "cursor-pointer" : "cursor-default opacity-45",
            )}
          >
            <IconBars />
            Detaylı Analiz
            <span className="flex transition-transform duration-200" style={{ transform: open ? "rotate(180deg)" : "none" }}>
              <IconChevronDown />
            </span>
          </button>
        </div>
      </div>

      {open && st && (
        <div className="fs-fade grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] border-t border-(--fs-divider)">
          <div className="border-r border-(--fs-divider) px-5 py-[18px]">
            <Eyebrow className="mb-[14px]">BOYUT &amp; SIKIŞTIRMA</Eyebrow>
            <div className="flex flex-col gap-3">
              {st.sizes.map((z) => (
                <div key={z.label}>
                  <div className="mb-[5px] flex justify-between text-[12.5px]">
                    <span className="text-(--fs-text-3)">{z.label}</span>
                    <span className="font-mono font-semibold text-(--fs-text)">{z.value}</span>
                  </div>
                  <div className="h-[6px] overflow-hidden rounded-[3px] bg-(--fs-chip)">
                    <div className="h-full rounded-[3px]" style={{ width: z.width, background: z.color }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="border-r border-(--fs-divider) px-5 py-[18px]">
            <Eyebrow className="mb-[14px]">YAPI</Eyebrow>
            <div className="grid grid-cols-2 gap-[10px]">
              {st.structure.map((s) => (
                <div key={s.label} className="rounded-[10px] border border-(--fs-divider) bg-(--fs-subtle) px-3 py-[10px]">
                  <div className="text-[20px] font-semibold tracking-[-0.02em] text-(--fs-text)">{s.value}</div>
                  <div className="mt-[2px] text-[12px] text-(--fs-muted-2)">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="px-5 py-[18px]">
            <Eyebrow className="mb-[14px]">TİP DAĞILIMI</Eyebrow>
            <div className="mb-[14px] flex h-[10px] gap-[2px] overflow-hidden rounded-[5px]">
              {st.segs.map((g) => (
                <div key={g.label} style={{ width: g.width, background: g.color }} />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {st.legend.map((g) => (
                <div key={g.label} className="flex items-center gap-2 text-[12.5px]">
                  <span className="size-2 shrink-0 rounded-[2px]" style={{ background: g.color }} />
                  <span className="flex-1 text-(--fs-text-3)">{g.label}</span>
                  <span className="font-mono font-semibold text-(--fs-text)">{g.count}</span>
                  <span className="w-9 text-right font-mono text-(--fs-faint)">{g.pct}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
