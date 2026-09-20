"use client";

import { useMemo, useState, useCallback } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  FoldVertical,
  ImageIcon,
  Search,
  UnfoldVertical,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface JsonTreeViewProps {
  data: unknown;
  className?: string;
}

type JsonType =
  | "string"
  | "number"
  | "boolean"
  | "null"
  | "object"
  | "array"
  | "undefined";

function getJsonType(val: unknown): JsonType {
  if (val === null) return "null";
  if (val === undefined) return "undefined";
  if (Array.isArray(val)) return "array";
  return typeof val as JsonType;
}

function isImageUrl(url: string): boolean {
  return (
    url.startsWith("data:image/") ||
    /\.(png|jpe?g|svg|webp|gif|bmp|ico)($|\?)/i.test(url)
  );
}

function isHttpUrl(url: string): boolean {
  return url.startsWith("http://") || url.startsWith("https://");
}

function getAllContainerPaths(val: unknown, currentPath = "$"): string[] {
  const paths: string[] = [];
  const type = getJsonType(val);

  if (type === "object" || type === "array") {
    paths.push(currentPath);
    if (type === "object") {
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        const subPath = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k)
          ? `${currentPath}.${k}`
          : `${currentPath}["${k.replace(/"/g, '\\"')}"]`;
        paths.push(...getAllContainerPaths(v, subPath));
      }
    } else if (type === "array") {
      (val as unknown[]).forEach((item, idx) => {
        paths.push(...getAllContainerPaths(item, `${currentPath}[${idx}]`));
      });
    }
  }

  return paths;
}

function matchesSearch(key: string, val: unknown, query: string): boolean {
  const q = query.toLowerCase();
  if (key.toLowerCase().includes(q)) return true;

  const type = getJsonType(val);
  if (type === "string" && (val as string).toLowerCase().includes(q)) {
    return true;
  }
  if (type === "number" || type === "boolean") {
    return String(val).toLowerCase().includes(q);
  }
  if (type === "null" && "null".includes(q)) return true;

  if (type === "object" && val !== null) {
    return Object.entries(val as Record<string, unknown>).some(([k, v]) =>
      matchesSearch(k, v, q),
    );
  }

  if (type === "array") {
    return (val as unknown[]).some((item, idx) =>
      matchesSearch(String(idx), item, q),
    );
  }

  return false;
}

interface TreeNodeProps {
  keyName: string;
  value: unknown;
  path: string;
  depth: number;
  isLast?: boolean;
  collapsedPaths: Set<string>;
  onToggleCollapse: (path: string) => void;
  onCopyPath: (path: string) => void;
  copiedPath: string | null;
  searchQuery: string;
}

function TreeNode({
  keyName,
  value,
  path,
  depth,
  collapsedPaths,
  onToggleCollapse,
  onCopyPath,
  copiedPath,
  searchQuery,
}: TreeNodeProps) {
  const type = getJsonType(value);
  const isContainer = type === "object" || type === "array";
  const isCollapsed = collapsedPaths.has(path);
  const [showPreview, setShowPreview] = useState(false);

  // If search query is active and this node or its descendants don't match, hide it
  if (searchQuery.trim() && !matchesSearch(keyName, value, searchQuery)) {
    return null;
  }

  const childEntries: { key: string; val: unknown; subPath: string }[] = [];
  if (isContainer && value !== null) {
    if (type === "object") {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        const subPath = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k)
          ? `${path}.${k}`
          : `${path}["${k.replace(/"/g, '\\"')}"]`;
        childEntries.push({ key: k, val: v, subPath });
      }
    } else if (type === "array") {
      (value as unknown[]).forEach((item, idx) => {
        childEntries.push({
          key: `[${idx}]`,
          val: item,
          subPath: `${path}[${idx}]`,
        });
      });
    }
  }

  const containerSummary =
    type === "array"
      ? `[${(value as unknown[]).length} items]`
      : type === "object"
        ? `{${Object.keys(value as object).length} keys}`
        : "";

  const isCopied = copiedPath === path;
  const isString = type === "string";
  const strVal = isString ? (value as string) : "";
  const isImage = isString && isImageUrl(strVal);
  const isUrl = isString && isHttpUrl(strVal);

  return (
    <div className="select-text font-mono text-[12.5px] leading-relaxed">
      {/* Node Header Row */}
      <div
        className={cn(
          "group flex items-center justify-between gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-muted/60",
          isCopied && "bg-primary/10",
        )}
      >
        <div className="flex items-center gap-1.5 overflow-hidden min-w-0">
          {/* Caret / Spacer */}
          {isContainer ? (
            <button
              type="button"
              onClick={() => onToggleCollapse(path)}
              className="flex size-4.5 items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer shrink-0 transition-transform"
              title={isCollapsed ? "Genişlet" : "Daralt"}
              aria-label={isCollapsed ? `${keyName} dalını genişlet` : `${keyName} dalını daralt`}
            >
              {isCollapsed ? (
                <ChevronRight className="size-3.5" />
              ) : (
                <ChevronDown className="size-3.5" />
              )}
            </button>
          ) : (
            <span className="inline-block size-4.5 shrink-0" />
          )}

          {/* Key Label */}
          <button
            type="button"
            disabled={!isContainer}
            onClick={() => isContainer && onToggleCollapse(path)}
            className={cn(
              "font-semibold truncate text-left",
              isContainer ? "cursor-pointer hover:underline" : "cursor-default",
              keyName.startsWith("[")
                ? "text-indigo-600 dark:text-indigo-400"
                : "text-foreground",
            )}
          >
            {keyName}
          </button>

          {/* Separator colon */}
          <span className="text-muted-foreground/60 shrink-0">:</span>

          {/* Type Badge */}
          <span
            className={cn(
              "rounded px-1.5 py-0.2 text-[9.5px] font-bold uppercase shrink-0 select-none",
              type === "string" && "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
              type === "number" && "bg-blue-500/10 text-blue-600 dark:text-blue-400",
              type === "boolean" && "bg-purple-500/10 text-purple-600 dark:text-purple-400",
              type === "object" && "bg-amber-500/10 text-amber-600 dark:text-amber-400",
              type === "array" && "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
              type === "null" && "bg-zinc-500/10 text-zinc-500",
            )}
          >
            {type}
          </span>

          {/* Primitive Value Representation */}
          {!isContainer && (
            <div className="flex items-center gap-1.5 min-w-0">
              {type === "string" && (
                <span className="truncate text-emerald-700 dark:text-emerald-300 font-medium">
                  &quot;{strVal}&quot;
                </span>
              )}
              {type === "number" && (
                <span className="text-blue-700 dark:text-blue-300 font-bold">
                  {String(value)}
                </span>
              )}
              {type === "boolean" && (
                <span className="text-purple-700 dark:text-purple-300 font-bold">
                  {String(value)}
                </span>
              )}
              {type === "null" && (
                <span className="text-zinc-500 italic font-semibold">null</span>
              )}

              {/* URL & Image Link Actions */}
              {isUrl && (
                <div className="relative inline-flex items-center gap-1 ml-1 shrink-0">
                  <a
                    href={strVal}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex size-4 items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted"
                    title="Bağlantıyı yeni sekmede aç"
                  >
                    <ExternalLink className="size-3" />
                  </a>

                  {isImage && (
                    <div
                      className="relative"
                      onMouseEnter={() => setShowPreview(true)}
                      onMouseLeave={() => setShowPreview(false)}
                    >
                      <button
                        type="button"
                        className="inline-flex size-4 items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                        title="Resmi önizle"
                      >
                        <ImageIcon className="size-3 text-emerald-500" />
                      </button>

                      {showPreview && (
                        <div className="absolute left-6 top-0 z-50 rounded-lg border border-border bg-card p-1 shadow-xl animate-in fade-in zoom-in-95 duration-150">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={strVal}
                            alt="Önizleme"
                            className="max-h-40 max-w-56 rounded object-contain bg-muted/40"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Container summary if collapsed or preview */}
          {isContainer && (
            <span className="text-xs text-muted-foreground ml-1">
              {containerSummary}
            </span>
          )}
        </div>

        {/* Right side: Quick JSONPath Copy button (visible on hover) */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => onCopyPath(path)}
            className="flex items-center gap-1 rounded bg-muted/80 hover:bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
            title={`JSONPath Kopyala: ${path}`}
          >
            {isCopied ? (
              <>
                <Check className="size-3 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  Kopyalandı!
                </span>
              </>
            ) : (
              <>
                <Copy className="size-3" />
                <span className="font-mono">{path}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Children (if container and not collapsed) */}
      {isContainer && !isCollapsed && childEntries.length > 0 && (
        <div className="ml-2.5 border-l border-border/50 pl-3.5 pt-0.5 space-y-0.5">
          {childEntries.map((child, idx) => (
            <TreeNode
              key={child.subPath}
              keyName={child.key}
              value={child.val}
              path={child.subPath}
              depth={depth + 1}
              isLast={idx === childEntries.length - 1}
              collapsedPaths={collapsedPaths}
              onToggleCollapse={onToggleCollapse}
              onCopyPath={onCopyPath}
              copiedPath={copiedPath}
              searchQuery={searchQuery}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function JsonTreeView({ data, className }: JsonTreeViewProps) {
  const [collapsedPaths, setCollapsedPaths] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const allContainers = useMemo(() => {
    return getAllContainerPaths(data, "$");
  }, [data]);

  const toggleCollapse = useCallback((path: string) => {
    setCollapsedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  const handleExpandAll = useCallback(() => {
    setCollapsedPaths(new Set());
  }, []);

  const handleCollapseAll = useCallback(() => {
    // Collapse all container paths except root
    setCollapsedPaths(new Set(allContainers.filter((p) => p !== "$")));
  }, [allContainers]);

  const handleCopyPath = useCallback((path: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(path);
      setCopiedPath(path);
      setTimeout(() => setCopiedPath(null), 2000);
    }
  }, []);

  return (
    <div className={cn("flex h-full flex-col", className)}>
      {/* Tree Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/20 px-3 py-2 text-xs">
        {/* Search */}
        <div className="flex flex-1 items-center gap-1.5 rounded-md border border-border/60 bg-background/80 px-2 py-1 shadow-2xs max-w-sm">
          <Search className="size-3.5 text-muted-foreground shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ağaçta anahtar veya değer ara..."
            aria-label="Ağaçta ara"
            className="flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="text-muted-foreground hover:text-foreground cursor-pointer"
              title="Aramayı temizle"
            >
              <X className="size-3" />
            </button>
          )}
        </div>

        {/* Expand / Collapse Actions */}
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={handleExpandAll}
            className="h-7 px-2 text-[11px] font-semibold cursor-pointer shadow-2xs"
            title="Tüm dalları aç"
          >
            <UnfoldVertical className="mr-1 size-3.5" />
            <span>Tümünü Genişlet</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={handleCollapseAll}
            className="h-7 px-2 text-[11px] font-semibold cursor-pointer shadow-2xs"
            title="Tüm dalları kapat"
          >
            <FoldVertical className="mr-1 size-3.5" />
            <span>Tümünü Daralt</span>
          </Button>
        </div>
      </div>

      {/* Tree Content Area */}
      <div className="flex-1 overflow-auto p-3.5">
        <TreeNode
          keyName="$"
          value={data}
          path="$"
          depth={0}
          collapsedPaths={collapsedPaths}
          onToggleCollapse={toggleCollapse}
          onCopyPath={handleCopyPath}
          copiedPath={copiedPath}
          searchQuery={searchQuery}
        />
      </div>
    </div>
  );
}
