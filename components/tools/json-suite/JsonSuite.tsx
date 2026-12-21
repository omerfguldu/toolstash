"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useFocusMode } from "@/hooks/useFocusMode";
import { jsonSchemaText } from "@/lib/jsonSuite";
import { cn } from "@/lib/utils";
import { ActionsPanel } from "./ActionsPanel";
import { IconArrowRight, IconCollapse, IconCompare, IconExpand } from "./icons";
import { InputPanel, dragHasFiles } from "./InputPanel";
import { OutputPanel } from "./OutputPanel";
import { SchemaModal } from "./SchemaModal";
import { StatsSection } from "./StatsSection";
import { useJsonSuite } from "./useJsonSuite";

const headerBtn =
  "flex h-[34px] items-center gap-2 whitespace-nowrap rounded-[9px] border border-(--fs-border) bg-(--fs-card) px-3 text-[13px] font-medium text-(--fs-text-2) hover:border-(--fs-border-hover) hover:text-(--fs-text)";

export function JsonSuite({ fontClassName }: { fontClassName?: string }) {
  const m = useJsonSuite();
  const { focusMode, setFocusMode } = useFocusMode();
  const [schemaOpen, setSchemaOpen] = useState(false);
  // Which panel fills the screen while the chrome is hidden: both (with the actions), or just one of them.
  const [soloPane, setSoloPane] = useState<"in" | "out" | null>(null);
  const solo = focusMode ? soloPane : null;
  const closeSchema = useCallback(() => setSchemaOpen(false), []);

  useEffect(() => () => setFocusMode(false), [setFocusMode]);

  const enterFocus = (pane: "in" | "out" | null) => {
    setSoloPane(pane);
    setFocusMode(true);
  };
  const leaveFocus = useCallback(() => setFocusMode(false), [setFocusMode]);
  const togglePane = (pane: "in" | "out") => (solo === pane ? leaveFocus() : enterFocus(pane));

  useEffect(() => {
    if (!focusMode) return;
    const onKey = (e: KeyboardEvent) => {
      // Escape inside a text field (the URL box) belongs to that field.
      if (e.key === "Escape" && !e.defaultPrevented && !(e.target instanceof HTMLInputElement)) leaveFocus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusMode, leaveFocus]);

  // A file dropped outside the input panel would make the browser open it and leave the page (losing the work).
  useEffect(() => {
    const keepPage = (e: DragEvent) => {
      if (dragHasFiles(e)) e.preventDefault();
    };
    window.addEventListener("dragover", keepPage);
    window.addEventListener("drop", keepPage);
    return () => {
      window.removeEventListener("dragover", keepPage);
      window.removeEventListener("drop", keepPage);
    };
  }, []);

  const panelHeight = focusMode
    ? m.layout !== "top" || solo
      ? "calc(100vh - 60px)"
      : "calc(100vh - 250px)"
    : "clamp(480px, calc(100vh - 300px), 780px)";

  return (
    <div className={cn("fs-suite min-h-full bg-(--fs-page-bg) text-[14px] text-(--fs-text) antialiased", fontClassName)}>
      <main
        className="flex-1 [animation:fsFade_.3s_ease]"
        style={{ padding: focusMode ? "14px 16px 16px" : "28px 28px 48px" }}
      >
        {focusMode ? (
          <div className="mb-3 flex items-center gap-[10px]">
            <button
              type="button"
              title="Çık"
              onClick={leaveFocus}
              className="flex h-8 cursor-pointer items-center gap-2 rounded-[9px] border border-(--fs-border) bg-(--fs-card) px-3 text-[13px] font-semibold text-(--fs-text-2) hover:border-(--fs-border-hover)"
            >
              <IconCollapse />
              Daralt
            </button>
            <span className="text-[13.5px] font-semibold text-(--fs-text)">
              JSON Suite{solo && <span className="font-medium text-(--fs-muted-2)"> · {solo === "in" ? "Giriş" : "Çıktı"}</span>}
            </span>
            <span className="text-[12px] text-(--fs-faint-2)">Esc ile çık</span>
          </div>
        ) : (
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-[24px] font-bold tracking-[-0.025em] text-(--fs-text)">JSON Suite</h1>
              <p className="mt-1 text-pretty text-[14px] text-(--fs-muted)">
                Biçimlendir, doğrula, onar ve analiz et — veriniz tarayıcınızdan çıkmaz.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                title="Sadece editörleri göster"
                onClick={() => enterFocus(null)}
                className={cn(headerBtn, "cursor-pointer")}
              >
                <IconExpand />
                Tam Ekran
              </button>
              <Link href="/json-diff" className={headerBtn}>
                <IconCompare />
                JSON Karşılaştır
                <IconArrowRight />
              </Link>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-[14px]">
          {solo !== "out" && <InputPanel m={m} height={panelHeight} focused={solo === "in"} onFocus={() => togglePane("in")} />}
          {!solo && <ActionsPanel m={m} height={panelHeight} />}
          {solo !== "in" && <OutputPanel m={m} height={panelHeight} focused={solo === "out"} onFocus={() => togglePane("out")} />}
        </div>

        {!focusMode && <StatsSection m={m} onOpenSchema={() => setSchemaOpen(true)} />}
      </main>

      {schemaOpen && m.ok && (
        <SchemaModal
          text={jsonSchemaText(m.result, m.tsRoot || "Root")}
          onClose={closeSchema}
          fontClassName={fontClassName}
        />
      )}
    </div>
  );
}
