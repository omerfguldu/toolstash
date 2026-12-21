"use client";

import { usePathname } from "next/navigation";
import { useLingui } from "@lingui/react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useHistory } from "@/hooks/useHistory";
import { formatRelativeTime } from "@/lib/history";
import { cn } from "@/lib/utils";
import { findToolGroup, toolLabel, translateGroupCrumb } from "@/lib/tools";

interface HeaderProps {
  onOpenPalette: () => void;
}

// History entries only store the tool's display name, so dots are keyed by name.
const DOT_BY_TOOL: [RegExp, string][] = [
  [/JWT/i, "#8B5CF6"],
  [/UUID|Üretici|Generator/i, "#10B981"],
  [/Hash/i, "#F59E0B"],
  [/Metin|Diff Checker|Text/i, "#EC4899"],
];
const dotFor = (tool: string) => DOT_BY_TOOL.find(([re]) => re.test(tool))?.[1] ?? "var(--fs-primary)";

export function Header({ onOpenPalette }: HeaderProps) {
  const { history, clearHistory } = useHistory();
  const { i18n } = useLingui();
  const pathname = usePathname();
  const match = findToolGroup(pathname);
  // On the home page the aurora background runs behind the header instead of stopping at its edge.
  const onHome = pathname === "/";

  return (
    <header className={cn(
        "fs-chrome sticky top-0 z-30 flex h-14 shrink-0 items-center gap-4 border-b px-6",
        onHome
          ? "border-transparent bg-transparent"
          : "border-(--fs-chrome-border) bg-(--fs-header-bg) backdrop-blur-[10px]",
      )}>
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden whitespace-nowrap text-[13px] text-(--fs-muted-2)">
        {match && (
          <>
            <span className="truncate">{translateGroupCrumb(i18n, match.groupTitle)}</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0" aria-hidden="true">
              <path d="m9 6 6 6-6 6" />
            </svg>
            <span className="truncate font-medium text-(--fs-text)">{toolLabel(i18n, match.tool)}</span>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenPalette}
        className="flex h-9 min-w-[110px] flex-[0_1_420px] cursor-text items-center gap-[10px] overflow-hidden rounded-[10px] border border-(--fs-border) bg-(--fs-card) pl-3 pr-2 text-left text-(--fs-muted-2) hover:border-(--fs-border-hover)"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className="flex-1 truncate text-[13.5px]">{i18n._("header.search_placeholder")}</span>
        <span className="rounded-[5px] border border-(--fs-border) bg-(--fs-chrome-hover) px-[6px] py-[2px] font-mono text-[11px] text-(--fs-muted)">
          ⌘K
        </span>
      </button>

      <Popover>
        <PopoverTrigger
          aria-label={i18n._("header.history")}
          title={i18n._("header.history")}
          className="flex h-9 shrink-0 cursor-pointer items-center gap-[6px] rounded-[10px] border border-(--fs-border) bg-(--fs-card) px-[10px] text-[13px] font-medium text-(--fs-text-2) hover:border-(--fs-border-hover)"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
            <path d="M12 7v5l3 2" />
          </svg>
          <span className="rounded-[5px] bg-(--fs-accent-bg) px-[6px] py-px text-[11px] font-semibold text-(--fs-accent-text)">
            {history.length}
          </span>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={8}
          className="fs-chrome w-[340px] gap-0 overflow-hidden rounded-[12px] border border-(--fs-border) bg-(--fs-card) p-0 text-(--fs-text) shadow-(--fs-shadow-pop) ring-0"
        >
          <div className="flex items-center justify-between border-b border-(--fs-divider) px-[14px] py-3">
            <span className="text-[12px] font-semibold tracking-[0.04em] text-(--fs-muted)">
              {i18n._("header.last_actions")}
            </span>
            {history.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="cursor-pointer border-none bg-transparent p-0 text-[12px] text-(--fs-primary)"
              >
                {i18n._("header.clear")}
              </button>
            )}
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            {history.length === 0 ? (
              <div className="px-[14px] py-6 text-center text-[13px] text-(--fs-muted)">
                {i18n._("header.no_actions")}
              </div>
            ) : (
              history.map((entry, index) => (
                <div
                  // History entries have no stable id (same tool/snippet can
                  // repeat) and the whole list is replaced wholesale on every
                  // update — an index key is safe here.
                  // oxlint-disable-next-line react/no-array-index-key
                  key={index}
                  className="flex items-start gap-[10px] px-[14px] py-[10px] hover:bg-(--fs-chrome-hover)"
                >
                  <div className="mt-[7px] size-[6px] shrink-0 rounded-[3px]" style={{ background: dotFor(entry.tool) }} />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2">
                      <span className="text-[13px] font-medium">{entry.tool}</span>
                      <span className="whitespace-nowrap text-[11.5px] text-(--fs-faint)">
                        {formatRelativeTime(entry.timestamp)}
                      </span>
                    </div>
                    <div className="mt-[2px] truncate font-mono text-[11.5px] text-(--fs-muted-2)">{entry.snippet}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>
    </header>
  );
}
