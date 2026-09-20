"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDownAz,
  ArrowDownZa,
  ArrowLeftRight,
  Braces,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Eraser,
  FileCode,
  FoldVertical,
  Globe,
  Loader2,
  Network,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  UnfoldVertical,
  Upload,
} from "lucide-react";
import type * as monacoEditor from "monaco-editor";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { useHistory } from "@/hooks/useHistory";
import { JsonStatsBar } from "./JsonStatsBar";
import { JsonTreeView } from "./JsonTreeView";
import {
  analyzeJson,
  formatJson,
  jsonToTypeScript,
  minifyJson,
  repairJson,
  sortJsonKeys,
  stripEmptyValues,
  validateJson,
  type JsonRepairChange,
} from "@/lib/json";
import { cn } from "@/lib/utils";
import type { IndentOption, ValidationResult } from "@/lib/validation";

const CodeEditor = dynamic(
  () => import("@/components/CodeEditor").then((m) => m.CodeEditor),
  {
    ssr: false,
    loading: () => <div className="size-full animate-pulse bg-muted" />,
  },
);

const SAMPLE_JSON = `{
  "name": "FnStack",
  "tools": ["json", "yaml", "xml", "csv"],
  "active": true
}`;

const INDENT_OPTIONS = [2, 4, "tab"] as const;

export function JsonFormatterTool() {
  const [input, setInput] = useState(SAMPLE_JSON);
  const [indent, setIndent] = useState<IndentOption>(2);
  const [minify, setMinify] = useState(false);
  const [viewMode, setViewMode] = useState<"code" | "tree" | "ts">("code");
  const [tsDeclarationType, setTsDeclarationType] = useState<"interface" | "type">("interface");
  const [tsExportKeyword, setTsExportKeyword] = useState(true);
  const [tsRootName, setTsRootName] = useState("Root");
  const { copied, copy } = useCopyToClipboard();
  const { addEntry } = useHistory();

  // Monaco Editor References for code folding (Genişlet / Daralt)
  const inputEditorRef = useRef<monacoEditor.editor.IStandaloneCodeEditor | null>(null);
  const outputEditorRef = useRef<monacoEditor.editor.IStandaloneCodeEditor | null>(null);

  const foldEditorExceptRoot = async (editor: monacoEditor.editor.IStandaloneCodeEditor) => {
    try {
      // 1. Monaco'nun yerleşik FoldingController katmanına eriş
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const foldingController = (editor as any)?.getContribution?.("editor.contrib.folding");
      let foldingModel = foldingController?.foldingModel;
      if (!foldingModel && typeof foldingController?.getFoldingModel === "function") {
        foldingModel = await foldingController.getFoldingModel();
      }

      if (foldingModel?.regions && foldingModel.regions.length > 0) {
        const regions = foldingModel.regions;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const toToggle: any[] = [];
        for (let i = 0; i < regions.length; i++) {
          const region = regions.toRegion(i);
          const isRoot = region.parentIndex === -1;
          if (isRoot) {
            // En dıştaki kök bloğu daima AÇIK tut
            if (region.isCollapsed) {
              toToggle.push(region);
            }
          } else {
            // Kök blok harici içerideki tüm elemanları DARALT
            if (!region.isCollapsed) {
              toToggle.push(region);
            }
          }
        }
        if (toToggle.length > 0) {
          foldingModel.toggleCollapseState(toToggle);
          return;
        }
      }
    } catch {
      // Hata durumunda action tabanlı fallback'e devam et
    }

    // Fallback: Seviye 2 ve üzerindeki tüm blokları daralt (kök seviye 1 açık kalır)
    for (let level = 2; level <= 7; level++) {
      editor.getAction(`editor.foldLevel${level}`)?.run();
    }
    // Kök bloğun (seviye 1 / 0-based satır 0) açık olduğundan emin ol
    editor.getAction("editor.unfold")?.run({ levels: 1, selectionLines: [0] });
  };

  const unfoldAllInEditor = async (editor: monacoEditor.editor.IStandaloneCodeEditor) => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const foldingController = (editor as any)?.getContribution?.("editor.contrib.folding");
      let foldingModel = foldingController?.foldingModel;
      if (!foldingModel && typeof foldingController?.getFoldingModel === "function") {
        foldingModel = await foldingController.getFoldingModel();
      }

      if (foldingModel?.regions && foldingModel.regions.length > 0) {
        const regions = foldingModel.regions;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const toToggle: any[] = [];
        for (let i = 0; i < regions.length; i++) {
          const region = regions.toRegion(i);
          if (region.isCollapsed) {
            toToggle.push(region);
          }
        }
        if (toToggle.length > 0) {
          foldingModel.toggleCollapseState(toToggle);
        }
      }
    } catch {
      // ignore
    }
    editor.getAction("editor.unfoldAll")?.run();
  };

  const handleFoldOutput = async (fold: boolean) => {
    if (!outputEditorRef.current) return;
    if (fold) {
      await foldEditorExceptRoot(outputEditorRef.current);
    } else {
      await unfoldAllInEditor(outputEditorRef.current);
    }
  };

  const handleFoldInput = async (fold: boolean) => {
    if (!inputEditorRef.current) return;
    if (fold) {
      await foldEditorExceptRoot(inputEditorRef.current);
    } else {
      await unfoldAllInEditor(inputEditorRef.current);
    }
  };

  // I/O States (Dosya yükleme, sürükle-bırak, URL fetch)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounterRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isUrlPopoverOpen, setIsUrlPopoverOpen] = useState(false);

  const isEmpty = input.trim() === "";

  const validation = useMemo<ValidationResult<unknown>>(() => {
    if (isEmpty) {
      return { isValid: false };
    }
    return validateJson(input);
  }, [input, isEmpty]);

  const isValid = !isEmpty && validation.isValid;
  const isInvalid = !isEmpty && !validation.isValid;

  const formatted = useMemo(() => {
    if (!isValid) return null;
    return minify ? minifyJson(input) : formatJson(input, indent);
  }, [input, indent, minify, isValid]);

  const tsOutput = useMemo(() => {
    if (!isValid || !validation.data) return null;
    return jsonToTypeScript(validation.data, {
      rootName: tsRootName,
      declarationType: tsDeclarationType,
      exportKeyword: tsExportKeyword,
    });
  }, [isValid, validation.data, tsRootName, tsDeclarationType, tsExportKeyword]);

  const stats = useMemo(() => {
    return analyzeJson(
      input,
      isValid ? validation.data : undefined,
      formatted?.data ?? null,
    );
  }, [input, isValid, validation.data, formatted?.data]);

  const markers = useMemo(() => {
    if (isEmpty || validation.isValid || validation.line === undefined) return [];
    const column = validation.column ?? 1;
    return [
      {
        startLineNumber: validation.line,
        startColumn: column,
        endLineNumber: validation.line,
        endColumn: column + 1,
        message: validation.error ?? "Geçersiz JSON",
      },
    ];
  }, [isEmpty, validation]);

  const handleCopy = () => {
    if (viewMode === "ts") {
      if (!tsOutput?.data) return;
      copy(tsOutput.data);
      addEntry("JSON Suite", tsOutput.data);
      return;
    }
    if (!formatted?.data) return;
    copy(formatted.data);
    addEntry("JSON Suite", formatted.data);
  };

  const handleDownload = () => {
    if (viewMode === "ts") {
      if (!tsOutput?.data) return;
      const filename = `${tsRootName.toLowerCase() || "types"}.ts`;
      const blob = new Blob([tsOutput.data], {
        type: "text/typescript;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addEntry("JSON Suite", `İndirildi: ${filename}`);
      return;
    }
    if (!formatted?.data) return;
    const filename = minify ? "fnstack-data.min.json" : "fnstack-data.json";
    const blob = new Blob([formatted.data], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addEntry("JSON Suite", `İndirildi: ${filename}`);
  };

  // Akıllı Veri Manipülasyonu & Tamir States & Handlers
  const [repairSuccessNotification, setRepairSuccessNotification] = useState<{
    count: number;
    changes: JsonRepairChange[];
  } | null>(null);
  const [actionNotification, setActionNotification] = useState<string | null>(null);
  const [undoState, setUndoState] = useState<{
    previousInput: string;
    actionLabel: string;
  } | null>(null);

  const repairPreview = useMemo(() => {
    if (!isInvalid || isEmpty) return null;
    return repairJson(input);
  }, [input, isInvalid, isEmpty]);

  const handleApplyRepair = () => {
    const result = repairJson(input);
    if (!result.isValid) return;

    setUndoState({
      previousInput: input,
      actionLabel: "Otomatik Tamir",
    });

    try {
      const parsed = JSON.parse(result.repaired);
      const formattedText = minify
        ? JSON.stringify(parsed)
        : JSON.stringify(parsed, null, indent === "tab" ? "\t" : indent);

      setInput(formattedText);
      const totalCount = result.changes.reduce(
        (acc, c) => acc + (c.count ?? 1),
        0,
      );
      setRepairSuccessNotification({
        count: totalCount,
        changes: result.changes,
      });
      setActionNotification(null);
      addEntry("JSON Suite", `Otomatik onarıldı (${totalCount} düzeltme)`);
    } catch {
      setInput(result.repaired);
    }
  };

  const handleSortKeys = (order: "asc" | "desc" = "asc") => {
    if (!isValid || !validation.data) return;
    setUndoState({
      previousInput: input,
      actionLabel: order === "asc" ? "A-Z Sıralama" : "Z-A Sıralama",
    });
    const sorted = sortJsonKeys(validation.data, order);
    const formattedText = minify
      ? JSON.stringify(sorted)
      : JSON.stringify(sorted, null, indent === "tab" ? "\t" : indent);
    setInput(formattedText);
    setActionNotification(`Anahtarlar ${order === "asc" ? "A-Z" : "Z-A"} olarak sıralandı`);
    setRepairSuccessNotification(null);
    addEntry("JSON Suite", `Anahtarlar ${order === "asc" ? "A-Z" : "Z-A"} sıralandı`);
  };

  const handleStripEmpty = () => {
    if (!isValid || !validation.data) return;
    setUndoState({
      previousInput: input,
      actionLabel: "Boş Değerleri Temizleme",
    });
    const stripped = stripEmptyValues(validation.data);
    const formattedText = minify
      ? JSON.stringify(stripped)
      : JSON.stringify(stripped, null, indent === "tab" ? "\t" : indent);
    setInput(formattedText);
    setActionNotification("Boş ve null değerler temizlendi");
    setRepairSuccessNotification(null);
    addEntry("JSON Suite", "Boş değerler temizlendi");
  };

  const handleUndo = () => {
    if (!undoState) return;
    const label = undoState.actionLabel;
    setInput(undoState.previousInput);
    setUndoState(null);
    setActionNotification(`${label} geri alındı`);
    setRepairSuccessNotification(null);
    addEntry("JSON Suite", `${label} geri alındı`);
  };

  const handleFileUpload = (file: File) => {
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".json")) {
      setUploadError("Yalnızca .json uzantılı dosyalar desteklenmektedir.");
      setTimeout(() => setUploadError(null), 4000);
      return;
    }

    setUploadError(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result;
      if (typeof text === "string") {
        setInput(text);
        addEntry("JSON Suite", `Dosya yüklendi: ${file.name}`);
      }
    };
    reader.readAsText(file);
  };

  useEffect(() => {
    const handleGlobalDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const handleGlobalDrop = (e: DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener("dragover", handleGlobalDragOver);
    window.addEventListener("drop", handleGlobalDrop);
    return () => {
      window.removeEventListener("dragover", handleGlobalDragOver);
      window.removeEventListener("drop", handleGlobalDrop);
    };
  }, []);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = "copy";
    }
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleFetchFromUrl = async (customUrl?: string) => {
    const targetUrl = (customUrl || urlInput).trim();
    if (!targetUrl) return;

    setIsFetchingUrl(true);
    setFetchError(null);

    try {
      const res = await fetch(targetUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }
      const rawText = await res.text();
      try {
        const parsed = JSON.parse(rawText);
        setInput(JSON.stringify(parsed, null, indent === "tab" ? "\t" : indent));
      } catch {
        setInput(rawText);
      }
      addEntry("JSON Suite", `URL yüklendi: ${targetUrl}`);
      setIsUrlPopoverOpen(false);
      setUrlInput("");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Bağlantı hatası";
      if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) {
        setFetchError("URL'den veri çekilemedi. CORS kısıtlaması veya geçersiz adres olabilir.");
      } else {
        setFetchError(msg);
      }
    } finally {
      setIsFetchingUrl(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col px-6 py-7">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">JSON Suite</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            JSON biçimlendirme, sıkıştırma ve doğrulama
          </p>
        </div>
        <Link
          href="/json-diff"
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-lg border border-border/80 bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:border-primary/50 hover:bg-muted transition-colors shadow-2xs cursor-pointer"
          title="İki JSON arasındaki farkları karşılaştırmak için JSON Karşılaştırıcı'yı açın"
        >
          <ArrowLeftRight className="size-3.5 text-primary" />
          <span>JSON Karşılaştır</span>
        </Link>
      </div>

      {/* Control Bar */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-2.5 shadow-xs">
        {/* Left: View & Format Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* 1. Görünüm Modu (Segmented Toggle) */}
          <div className="flex items-center rounded-lg border border-border/70 bg-muted/60 p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode("code")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer border",
                viewMode === "code"
                  ? "bg-card text-foreground font-semibold shadow-xs border-border/50"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <Code2 className="size-3.5" />
              <span>Metin / Kod</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("tree")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer border",
                viewMode === "tree"
                  ? "bg-card text-foreground font-semibold shadow-xs border-border/50"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <Network className="size-3.5" />
              <span>Ağaç Görünümü</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("ts")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer border",
                viewMode === "ts"
                  ? "bg-card text-foreground font-semibold shadow-xs border-border/50"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <FileCode className="size-3.5 text-blue-500" />
              <span>TypeScript</span>
            </button>
          </div>

          <div className="hidden h-5 w-px bg-border/80 sm:block" />

          {/* 2. Format / TypeScript Seçenekleri */}
          {viewMode === "ts" ? (
            <div className="flex flex-wrap items-center gap-2.5 animate-in fade-in duration-150">
              {/* Tip Türü (Interface vs Type) */}
              <div className="flex items-center gap-1.5">
                <span className="hidden text-[11px] font-bold tracking-wider text-muted-foreground uppercase md:inline">
                  Tip:
                </span>
                <div className="flex items-center rounded-lg border border-border/70 bg-muted/60 p-0.5 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setTsDeclarationType("interface")}
                    className={cn(
                      "flex items-center rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer border",
                      tsDeclarationType === "interface"
                        ? "bg-card text-foreground font-semibold shadow-xs border-border/50"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span>interface</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTsDeclarationType("type")}
                    className={cn(
                      "flex items-center rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer border",
                      tsDeclarationType === "type"
                        ? "bg-card text-foreground font-semibold shadow-xs border-border/50"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span>type</span>
                  </button>
                </div>
              </div>

              {/* Export Anahtarı Toggle */}
              <button
                type="button"
                onClick={() => setTsExportKeyword(!tsExportKeyword)}
                title={tsExportKeyword ? "export anahtar kelimesi aktif" : "export anahtar kelimesi kapalı"}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer shadow-2xs",
                  tsExportKeyword
                    ? "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300 font-semibold"
                    : "border-border/70 bg-muted/60 text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="font-mono text-[11px]">export</span>
                <span className="text-[10px] opacity-75">{tsExportKeyword ? "Açık" : "Kapalı"}</span>
              </button>

              {/* Root Adı */}
              <div className="flex items-center gap-1.5">
                <span className="hidden text-[11px] font-bold tracking-wider text-muted-foreground uppercase lg:inline">
                  Root:
                </span>
                <input
                  type="text"
                  value={tsRootName}
                  onChange={(e) => setTsRootName(e.target.value)}
                  placeholder="Root"
                  aria-label="Root tip adı"
                  className="h-8 w-24 rounded-lg border border-border/70 bg-muted/40 px-2 py-1 text-xs font-mono font-semibold text-foreground focus:border-primary focus:outline-none"
                  title="Kök tip adı (varsayılan: Root)"
                />
              </div>
            </div>
          ) : (
            <div
              className={cn(
                "flex flex-wrap items-center gap-2.5 transition-opacity duration-150",
                viewMode === "tree" && "opacity-35 pointer-events-none select-none",
              )}
              title={viewMode === "tree" ? "Ağaç görünümünde biçimlendirme pasiftir" : undefined}
            >
              {/* Format Toggle (Girintili vs Sıkıştır) */}
              <div className="flex items-center gap-1.5">
                <span className="hidden text-[11px] font-bold tracking-wider text-muted-foreground uppercase md:inline">
                  Format:
                </span>
                <div className="flex items-center rounded-lg border border-border/70 bg-muted/60 p-0.5 shadow-2xs">
                  <button
                    type="button"
                    disabled={viewMode === "tree"}
                    onClick={() => setMinify(false)}
                    className={cn(
                      "flex items-center rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer border",
                      !minify
                        ? "bg-card text-foreground font-semibold shadow-xs border-border/50"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span>Girintili</span>
                  </button>
                  <button
                    type="button"
                    disabled={viewMode === "tree"}
                    onClick={() => setMinify(true)}
                    className={cn(
                      "flex items-center rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer border",
                      minify
                        ? "bg-card text-foreground font-semibold shadow-xs border-border/50"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span>Sıkıştır</span>
                  </button>
                </div>
              </div>

              {/* Girinti Seçici */}
              <div
                className={cn(
                  "flex items-center gap-1.5 transition-opacity duration-150",
                  (minify || viewMode === "tree") && "opacity-35 pointer-events-none select-none",
                )}
                title={minify ? "Sıkıştırma modunda girinti devre dışıdır" : undefined}
              >
                <span className="hidden text-[11px] font-bold tracking-wider text-muted-foreground uppercase lg:inline">
                  Girinti:
                </span>
                <div className="flex items-center rounded-lg border border-border/70 bg-muted/60 p-0.5 shadow-2xs">
                  {INDENT_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      disabled={minify || viewMode === "tree"}
                      onClick={() => setIndent(option)}
                      className={cn(
                        "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer border",
                        indent === option
                          ? "bg-card text-foreground font-semibold shadow-xs border-border/50"
                          : "border-transparent text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {option === "tab" ? "Tab" : `${option} boşluk`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Katlama / Dallar (Normal Girintili Mod) */}
              <div
                className={cn(
                  "flex items-center gap-1.5 transition-opacity duration-150",
                  minify && "opacity-35 pointer-events-none select-none",
                )}
                title={minify ? "Sıkıştırma modunda katlama devre dışıdır" : "Kod bloklarını katla veya aç"}
              >
                <span className="hidden text-[11px] font-bold tracking-wider text-muted-foreground uppercase lg:inline">
                  Dallar:
                </span>
                <div className="flex items-center rounded-lg border border-border/70 bg-muted/60 p-0.5 shadow-2xs">
                  <button
                    type="button"
                    disabled={minify}
                    onClick={() => handleFoldOutput(false)}
                    className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-card cursor-pointer transition-colors"
                    title="Çıktıdaki tüm blokları genişlet/aç"
                  >
                    <UnfoldVertical className="size-3.5" />
                    <span className="hidden xl:inline">Genişlet</span>
                  </button>
                  <button
                    type="button"
                    disabled={minify}
                    onClick={() => handleFoldOutput(true)}
                    className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-card cursor-pointer transition-colors"
                    title="Çıktıdaki tüm blokları daralt/katla"
                  >
                    <FoldVertical className="size-3.5" />
                    <span className="hidden xl:inline">Daralt</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Middle: Smart Data Manipulation & Repair Tools */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            disabled={!isValid}
            onClick={() => handleSortKeys("asc")}
            title="Tüm anahtarları alfabetik (A'dan Z'ye) sırala"
            className="h-8 px-2.5 text-xs font-semibold cursor-pointer shadow-2xs border-border/70 hover:bg-muted"
          >
            <ArrowDownAz className="mr-1.5 size-3.5 text-primary" />
            <span>A-Z</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            disabled={!isValid}
            onClick={() => handleSortKeys("desc")}
            title="Tüm anahtarları ters alfabetik (Z'den A'ya) sırala"
            className="h-8 px-2.5 text-xs font-semibold cursor-pointer shadow-2xs border-border/70 hover:bg-muted"
          >
            <ArrowDownZa className="mr-1.5 size-3.5 text-primary" />
            <span>Z-A</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            disabled={!isValid}
            onClick={handleStripEmpty}
            title="null, undefined ve boş string değerlerini temizle"
            className="h-8 px-2.5 text-xs font-semibold cursor-pointer shadow-2xs border-border/70 hover:bg-muted"
          >
            <Eraser className="mr-1.5 size-3.5 text-primary" />
            <span>Boşları Sil</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            disabled={isEmpty || isValid || !repairPreview?.isValid}
            onClick={handleApplyRepair}
            title={
              isValid
                ? "JSON zaten geçerli formatta"
                : repairPreview?.isValid
                  ? `Hatalı JSON'ı otomatik onar (${repairPreview.changes.reduce((acc, c) => acc + (c.count ?? 1), 0)} düzeltme)`
                  : "JSON onarılamıyor"
            }
            className={cn(
              "h-8 px-2.5 text-xs font-semibold cursor-pointer shadow-2xs border-border/70 hover:bg-muted",
              repairPreview?.isValid &&
                "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20",
            )}
          >
            <Sparkles className="mr-1.5 size-3.5 text-emerald-500" />
            <span>Tamir Et</span>
          </Button>

          {/* Geri Al (Undo) Butonu */}
          {undoState && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleUndo}
              title={`${undoState.actionLabel} işlemini geri al ve önceki haline dön`}
              className="h-8 px-2.5 text-xs font-semibold cursor-pointer shadow-2xs border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 animate-in fade-in duration-150"
            >
              <Undo2 className="mr-1.5 size-3.5 text-amber-600 dark:text-amber-400" />
              <span>Geri Al</span>
            </Button>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          {isEmpty ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setInput(SAMPLE_JSON)}
              className="text-xs font-semibold cursor-pointer border-dashed"
            >
              <RotateCcw className="mr-1.5 size-3.5 text-primary" />
              <span>Örnek Yükle</span>
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setInput("")}
              className="text-xs font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
            >
              <Trash2 className="mr-1.5 size-3.5" />
              <span>Temizle</span>
            </Button>
          )}
        </div>
      </div>

      {/* Editor & Output Panels */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Input Panel */}
        <div className="flex h-[500px] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          <div className="flex items-center justify-between border-b border-border bg-muted/20 px-3.5 py-2 text-[12.5px] font-bold text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <span className="text-foreground mr-0.5">GİRİŞ</span>
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-mono font-medium text-muted-foreground">
                JSON
              </span>

              {/* Hidden File Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                  e.target.value = "";
                }}
                className="hidden"
                aria-label="Dosya seç"
              />

              {/* Upload File Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer border border-transparent hover:border-border/50"
                title="Cihazdan JSON dosyası yükle (.json)"
              >
                <Upload className="size-3" />
                <span>Dosya</span>
              </button>

              {/* Fetch from URL Popover */}
              <Popover open={isUrlPopoverOpen} onOpenChange={setIsUrlPopoverOpen}>
                <PopoverTrigger
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer border border-transparent hover:border-border/50"
                  title="Uzak URL veya API'den JSON çek"
                >
                  <Globe className="size-3" />
                  <span>URL</span>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-[330px] p-3 text-xs shadow-lg">
                  <div className="font-bold text-foreground mb-1.5 flex items-center justify-between">
                    <span>URL'den JSON Yükle</span>
                    <span className="text-[10px] font-normal text-muted-foreground">REST API</span>
                  </div>
                  <div className="flex gap-1.5 mt-2">
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleFetchFromUrl();
                      }}
                      placeholder="https://api.example.com/data.json"
                      className="flex-1 rounded-md border border-border bg-muted/40 px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                    />
                    <Button
                      size="sm"
                      disabled={isFetchingUrl || !urlInput.trim()}
                      onClick={() => handleFetchFromUrl()}
                      className="h-8 px-3 text-xs font-semibold cursor-pointer"
                    >
                      {isFetchingUrl ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        "Getir"
                      )}
                    </Button>
                  </div>
                  {fetchError && (
                    <div className="mt-2 rounded bg-destructive/10 p-2 text-[11px] text-destructive leading-normal">
                      {fetchError}
                    </div>
                  )}
                  <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                    <span>Örnek Deneme:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setUrlInput("https://dummyjson.com/products/1");
                        handleFetchFromUrl("https://dummyjson.com/products/1");
                      }}
                      className="text-primary hover:underline cursor-pointer font-medium"
                    >
                      dummyjson.com API
                    </button>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
            <div className="flex items-center gap-2">
              {!isEmpty && (
                <div className="flex items-center gap-0.5 border-r border-border/60 pr-2">
                  <button
                    type="button"
                    onClick={() => handleFoldInput(false)}
                    className="flex items-center rounded p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                    title="Girdideki tüm blokları genişlet/aç"
                    aria-label="Girdideki tüm blokları genişlet"
                  >
                    <UnfoldVertical className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFoldInput(true)}
                    className="flex items-center rounded p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                    title="Girdideki tüm blokları daralt/katla"
                    aria-label="Girdideki tüm blokları daralt"
                  >
                    <FoldVertical className="size-3.5" />
                  </button>
                </div>
              )}
              <div className="text-[11px] font-mono font-medium text-muted-foreground">
                {isEmpty ? (
                  "0 satır"
                ) : (
                  <span>
                    {input.split("\n").length} satır • {new Blob([input]).size} B
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Upload Error Banner */}
          {uploadError && (
            <div className="flex items-center justify-between border-b border-destructive/20 bg-destructive/10 px-3.5 py-2 text-xs text-destructive animate-in fade-in duration-150">
              <div className="flex items-center gap-1.5 font-medium">
                <AlertCircle className="size-3.5 shrink-0" />
                <span>{uploadError}</span>
              </div>
              <button
                type="button"
                onClick={() => setUploadError(null)}
                className="text-[11px] font-semibold hover:underline cursor-pointer opacity-80 hover:opacity-100"
              >
                Kapat
              </button>
            </div>
          )}

          {/* Action Notification Banner */}
          {actionNotification && (
            <div className="flex items-center justify-between border-b border-border/60 bg-muted/40 px-3.5 py-2 text-xs text-foreground animate-in fade-in duration-150">
              <div className="flex items-center gap-1.5 font-medium">
                <Check className="size-3.5 text-emerald-500 shrink-0" />
                <span>{actionNotification}</span>
              </div>
              <div className="flex items-center gap-2">
                {undoState && (
                  <button
                    type="button"
                    onClick={handleUndo}
                    className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    <Undo2 className="size-3" />
                    <span>Geri Al</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActionNotification(null)}
                  className="text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Kapat
                </button>
              </div>
            </div>
          )}

          {/* Repair Success Banner */}
          {repairSuccessNotification && (
            <div className="flex items-start justify-between border-b border-emerald-500/20 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-foreground animate-in fade-in duration-150">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                    JSON başarıyla onarıldı ({repairSuccessNotification.count} düzenleme yapıldı)
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {repairSuccessNotification.changes.map((c) => (
                      <span
                        key={c.id}
                        className="inline-flex items-center gap-1 rounded bg-card/80 px-2 py-0.5 text-[10.5px] border border-border/60 text-muted-foreground"
                      >
                        <span>{c.description}</span>
                        {c.count && c.count > 1 && (
                          <strong className="font-mono text-foreground">({c.count})</strong>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 ml-2">
                {undoState && (
                  <button
                    type="button"
                    onClick={handleUndo}
                    className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    <Undo2 className="size-3" />
                    <span>Geri Al</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRepairSuccessNotification(null)}
                  className="text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Kapat
                </button>
              </div>
            </div>
          )}

          <div
            className="relative flex-1 overflow-hidden"
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {isDragging && (
              <div className="pointer-events-none select-none absolute inset-0 z-50 flex flex-col items-center justify-center bg-card/95 backdrop-blur-xs border-2 border-dashed border-primary p-6 text-center animate-in fade-in duration-150">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-3">
                  <Upload className="size-6" />
                </div>
                <p className="text-sm font-bold text-foreground">JSON Dosyasını Buraya Bırakın</p>
                <p className="text-xs text-muted-foreground mt-1">Yalnızca .json uzantılı dosyalar yüklenir</p>
              </div>
            )}
            <CodeEditor
              value={input}
              onChange={(val) => {
                setInput(val);
                if (repairSuccessNotification) setRepairSuccessNotification(null);
                if (actionNotification) setActionNotification(null);
                if (undoState) setUndoState(null);
              }}
              language="json"
              markers={markers}
              ariaLabel="JSON girişi"
              onMount={(editor) => {
                inputEditorRef.current = editor;
              }}
            />
          </div>
        </div>

        {/* Output Panel */}
        <div
          className={cn(
            "flex h-[500px] flex-col overflow-hidden rounded-xl border bg-card shadow-xs transition-colors",
            isInvalid ? "border-destructive/60" : "border-border",
          )}
        >
          <div className="flex items-center justify-between border-b border-border bg-muted/20 px-3.5 py-2 text-[12.5px] font-bold text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="text-foreground">ÇIKTI</span>
              {isValid && (
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 text-[10px] font-mono font-bold",
                    viewMode === "ts"
                      ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {viewMode === "ts"
                    ? `TS ${tsDeclarationType.toUpperCase()}`
                    : viewMode === "tree"
                      ? "AĞAÇ"
                      : minify
                        ? "MİNİFİED"
                        : "FORMATLI"}
                </span>
              )}

              {/* Çıktı Katlama / Genişletme Düğmeleri */}
              {viewMode === "code" && !minify && isValid && (
                <div className="flex items-center gap-0.5 border-l border-border/60 pl-2">
                  <button
                    type="button"
                    onClick={() => handleFoldOutput(false)}
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer border border-transparent hover:border-border/60"
                    title="Çıktıdaki tüm blokları genişlet/aç"
                  >
                    <UnfoldVertical className="size-3" />
                    <span className="hidden sm:inline">Genişlet</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFoldOutput(true)}
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer border border-transparent hover:border-border/60"
                    title="Çıktıdaki tüm blokları daralt/katla"
                  >
                    <FoldVertical className="size-3" />
                    <span className="hidden sm:inline">Daralt</span>
                  </button>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              {isEmpty ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                  Bekleniyor
                </span>
              ) : isValid ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="size-3" />
                  <span>Geçerli JSON</span>
                  {viewMode === "code" && minify && formatted?.data && (
                    <span className="font-mono text-[10px] opacity-75">
                      (-{Math.max(0, Math.round((1 - formatted.data.length / Math.max(1, input.length)) * 100))}%)
                    </span>
                  )}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-destructive/20 bg-destructive/10 px-2.5 py-0.5 text-[11px] font-semibold text-destructive">
                  <AlertCircle className="size-3" />
                  <span>Geçersiz JSON</span>
                </span>
              )}

              {/* Download Button */}
              <Button
                size="sm"
                variant="outline"
                disabled={!isValid || (viewMode === "ts" ? !tsOutput?.isValid : !formatted?.isValid)}
                onClick={handleDownload}
                title={
                  viewMode === "ts"
                    ? "TypeScript tanım dosyası indir (.ts)"
                    : minify
                      ? "Minified JSON indir (.min.json)"
                      : "Formatlanmış JSON indir (.json)"
                }
                className="h-7 px-2.5 text-xs font-semibold cursor-pointer shadow-2xs"
              >
                <Download className="mr-1.5 size-3.5" />
                <span>İndir</span>
              </Button>

              {/* Copy Button */}
              <Button
                size="sm"
                disabled={!isValid || (viewMode === "ts" ? !tsOutput?.isValid : !formatted?.isValid)}
                onClick={handleCopy}
                title={
                  viewMode === "ts"
                    ? "TypeScript kodunu panoya kopyala"
                    : viewMode === "tree"
                      ? "JSON çıktısını panoya kopyala"
                      : "Çıktıyı panoya kopyala"
                }
                className="h-7 px-2.5 text-xs font-semibold cursor-pointer shadow-2xs"
              >
                {copied ? (
                  <>
                    <Check className="mr-1.5 size-3.5 text-emerald-400" />
                    <span>Kopyalandı! ✓</span>
                  </>
                ) : (
                  <>
                    <Copy className="mr-1.5 size-3.5" />
                    <span>Kopyala</span>
                  </>
                )}
              </Button>
            </div>
          </div>
          <div className="flex-1 overflow-hidden">
            {isEmpty ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <div className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-border/60 bg-muted/70 text-muted-foreground">
                  <Braces className="size-6 text-primary/70" />
                </div>
                <h3 className="text-sm font-bold text-foreground">
                  JSON Verisi Bekleniyor
                </h3>
                <p className="mt-1.5 max-w-[280px] text-xs leading-relaxed text-muted-foreground">
                  Biçimlendirmek, sıkıştırmak veya doğrulamak için sol taraftaki alana JSON girin.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setInput(SAMPLE_JSON)}
                  className="mt-4 border-dashed border-border text-xs font-semibold hover:border-primary/40 hover:bg-accent/60 cursor-pointer"
                >
                  <Sparkles className="mr-1.5 size-3.5 text-primary" />
                  <span>Örnek Veri Yükle</span>
                </Button>
              </div>
            ) : isInvalid ? (
              <div className="p-4 overflow-y-auto max-h-full">
                <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-destructive">
                  <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase">
                    <AlertCircle className="size-4 shrink-0 text-destructive" />
                    <span>Sözdizimi Hatası (Syntax Error)</span>
                  </div>
                  <p className="mt-2.5 font-mono text-[12.5px] leading-relaxed break-all text-destructive">
                    {validation.error}
                  </p>
                  {validation.line !== undefined && (
                    <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-destructive/15 px-2.5 py-1 text-xs font-mono font-semibold text-destructive">
                      <span>Satır {validation.line}</span>
                      <span>•</span>
                      <span>Sütun {validation.column}</span>
                    </div>
                  )}
                </div>

                {/* Auto-Fix Preview & Action Box */}
                {repairPreview?.isValid && repairPreview.changes.length > 0 && (
                  <div className="mt-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-foreground animate-in fade-in duration-200">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                          <Sparkles className="size-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                            Otomatik Onarılabilir ({repairPreview.changes.reduce((acc, c) => acc + (c.count ?? 1), 0)} düzenleme)
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            Hatalar tespit edildi, tek tıkla geçerli JSON formatına dönüştürülebilir.
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        onClick={handleApplyRepair}
                        className="h-8 px-3.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-xs"
                      >
                        <Sparkles className="mr-1.5 size-3.5" />
                        <span>Hemen Onar</span>
                      </Button>
                    </div>

                    <div className="mt-3 rounded-lg border border-emerald-500/20 bg-card/80 p-3 shadow-2xs">
                      <div className="text-[11px] font-semibold text-foreground mb-2 flex items-center gap-1.5">
                        <CheckCircle2 className="size-3.5 text-emerald-500" />
                        <span>Tespit Edilen Düzenlemeler:</span>
                      </div>
                      <ul className="space-y-1.5">
                        {repairPreview.changes.map((change) => (
                          <li
                            key={change.id}
                            className="flex items-center justify-between gap-2 text-[11.5px] text-muted-foreground"
                          >
                            <div className="flex items-center gap-2">
                              <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
                              <span>{change.description}</span>
                            </div>
                            {change.count && (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-mono font-bold text-foreground">
                                {change.count} adet
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            ) : viewMode === "tree" ? (
              <JsonTreeView data={validation.data} />
            ) : viewMode === "ts" ? (
              <CodeEditor
                value={tsOutput?.data ?? ""}
                language="typescript"
                readOnly
                ariaLabel="TypeScript çıktısı"
                onMount={(editor) => {
                  outputEditorRef.current = editor;
                }}
              />
            ) : (
              <CodeEditor
                value={formatted?.data ?? ""}
                language="json"
                readOnly
                ariaLabel="JSON çıktısı"
                onMount={(editor) => {
                  outputEditorRef.current = editor;
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Bottom: JSON Analytics & Stats Bar */}
      <JsonStatsBar stats={stats} isValid={isValid} isEmpty={isEmpty} />
    </div>
  );
}

