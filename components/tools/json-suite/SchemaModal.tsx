"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { copyToClipboard } from "@/lib/clipboard";
import { tokJson } from "@/lib/jsonSuite";
import { IconX } from "./icons";

export function SchemaModal({
  text,
  onClose,
  fontClassName,
}: {
  text: string;
  onClose: () => void;
  fontClassName?: string;
}) {
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const lines = useMemo(() => text.split("\n").map((l) => tokJson(l)), [text]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // Modal behaviour: Escape closes, Tab stays inside, focus moves in and returns to the opener.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const box = dialogRef.current;
    box?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab" || !box) return;
      const items = [...box.querySelectorAll<HTMLElement>("button:not([tabindex='-1'])")];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === box)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      } else if (!box.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [onClose]);

  const copy = async () => {
    const done = await copyToClipboard(text);
    setCopied(done ? "ok" : "fail");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), 1600);
  };

  return createPortal(
    <div
      className={`fs-suite ${fontClassName ?? ""} fixed inset-0 z-[100] flex items-center justify-center p-6`}
    >
      <button
        type="button"
        aria-label="Kapat"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default border-none bg-(--fs-overlay) backdrop-blur-[2px]"
      />
      <dialog
        ref={dialogRef}
        open
        tabIndex={-1}
        aria-modal="true"
        aria-labelledby="fs-schema-title"
        className="relative m-0 flex border-0 p-0 text-(--fs-text) outline-none max-h-[80vh] w-[640px] max-w-full flex-col overflow-hidden rounded-[14px] bg-(--fs-card) shadow-(--fs-shadow-modal) [animation:fsFade_.18s_ease]"
      >
        <div className="flex items-center gap-[10px] border-b border-(--fs-divider) px-[18px] py-4">
          <div className="flex-1">
            <div id="fs-schema-title" className="text-[15px] font-semibold text-(--fs-text)">
              JSON Schema
            </div>
            <div className="mt-[2px] text-[12.5px] text-(--fs-muted-2)">Draft 7 · mevcut yapıdan türetildi</div>
          </div>
          <button
            type="button"
            aria-label="Kapat"
            onClick={onClose}
            className="flex size-[30px] cursor-pointer items-center justify-center rounded-[8px] border-none bg-transparent text-(--fs-muted-2) hover:bg-(--fs-chip)"
          >
            <IconX size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-auto bg-(--fs-schema-bg) py-3 font-mono text-[12.5px] leading-[21px]">
          {lines.map((tokens, i) => (
            // oxlint-disable-next-line react/no-array-index-key -- line numbers are positional
            <div key={i} className="flex">
              <span className="w-12 shrink-0 pr-[14px] text-right text-(--fs-faint-2)">{i + 1}</span>
              <span className="whitespace-pre">
                {tokens.map((t, j) => (
                  // oxlint-disable-next-line react/no-array-index-key -- tokens are positional
                  <span key={j} style={{ color: t.c }}>
                    {t.t}
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 border-t border-(--fs-divider) px-[18px] py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-[34px] cursor-pointer rounded-[8px] border border-(--fs-border) bg-(--fs-card) px-[14px] text-[13px] font-medium text-(--fs-text-2)"
          >
            Kapat
          </button>
          <button
            type="button"
            onClick={() => void copy()}
            className="h-[34px] cursor-pointer rounded-[8px] border-none bg-(--fs-primary) px-[14px] text-[13px] font-semibold text-(--fs-on-primary) hover:bg-(--fs-primary-hover)"
          >
            {copied === "ok" ? "Kopyalandı ✓" : copied === "fail" ? "Kopyalanamadı" : "Schema'yı Kopyala"}
          </button>
        </div>
      </dialog>
    </div>,
    document.body,
  );
}
