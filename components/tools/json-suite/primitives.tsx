import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { IconCollapse, IconExpand } from "./icons";

export interface SegOption<T> {
  label: string;
  value: T;
  title?: string;
}

export function Seg<T extends string | number>({
  options,
  value,
  onChange,
  mono,
  stretch,
  vertical,
}: {
  options: SegOption<T>[];
  value: T;
  onChange: (v: T) => void;
  mono?: boolean;
  stretch?: boolean;
  /** Options stacked one per row, each full width. */
  vertical?: boolean;
}) {
  return (
    <div className={cn("flex rounded-[8px] bg-(--fs-seg) p-[2px]", vertical && "flex-col gap-[2px]")}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            title={o.title}
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-[26px] cursor-pointer whitespace-nowrap rounded-[6px] border-none px-[10px] text-[12.5px]",
              mono && "font-mono",
              stretch && "flex-1 text-center",
              vertical && "w-full text-left",
              on
                ? "bg-(--fs-card) font-semibold text-(--fs-text) shadow-(--fs-shadow-seg)"
                : "bg-transparent font-medium text-(--fs-muted)",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({ on, color = "var(--fs-primary)" }: { on: boolean; color?: string }) {
  return (
    <span
      className="relative inline-block h-4 w-7 rounded-[8px] transition-[background] duration-150"
      style={{ background: on ? color : "var(--fs-off)" }}
    >
      <span
        className="absolute top-[2px] size-3 rounded-[6px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-[left] duration-150"
        style={{ left: on ? 14 : 2 }}
      />
    </span>
  );
}

export type BadgeTone = "idle" | "ok" | "err";

const BADGE: Record<BadgeTone, { cls: string; dot: string }> = {
  idle: { cls: "bg-(--fs-chip) text-(--fs-muted)", dot: "var(--fs-faint)" },
  ok: { cls: "bg-(--fs-ok-bg) text-(--fs-ok-text)", dot: "var(--fs-ok-dot)" },
  err: { cls: "bg-(--fs-err-bg) text-(--fs-err-text)", dot: "var(--fs-err-dot)" },
};

export function StatusBadge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return (
    <div
      className={cn(
        "flex h-[26px] items-center gap-[6px] whitespace-nowrap rounded-[7px] px-[9px] text-[12px] font-semibold",
        BADGE[tone].cls,
      )}
    >
      <span className="size-[6px] rounded-[3px]" style={{ background: BADGE[tone].dot }} />
      {children}
    </div>
  );
}

/** Section title used across panels: 11px / 600 / 0.07em tracking. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("text-[11px] font-semibold tracking-[0.07em] text-(--fs-muted-2)", className)}>
      {children}
    </div>
  );
}

export const btnBase =
  "flex h-[30px] items-center gap-[6px] whitespace-nowrap rounded-[8px] px-[10px] text-[13px] font-medium";

export const toolBtn = (disabled: boolean) =>
  cn(
    btnBase,
    "border border-(--fs-border) bg-(--fs-card) text-(--fs-text-2)",
    disabled ? "cursor-default opacity-45" : "cursor-pointer",
  );

/** Full-screen toggle in a panel header: shows just this panel with the app chrome hidden. */
export function FocusBtn({ focused, label, onClick }: { focused: boolean; label: string; onClick: () => void }) {
  const text = focused ? `${label} tam ekranından çık` : `${label} tam ekran`;
  return (
    <button
      type="button"
      title={text}
      aria-label={text}
      aria-pressed={focused}
      onClick={onClick}
      className={cn(
        "flex size-[30px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] border-none",
        focused
          ? "bg-(--fs-accent-bg) text-(--fs-accent-text)"
          : "bg-transparent text-(--fs-muted-2) hover:bg-(--fs-chip) hover:text-(--fs-text)",
      )}
    >
      {focused ? <IconCollapse /> : <IconExpand />}
    </button>
  );
}
