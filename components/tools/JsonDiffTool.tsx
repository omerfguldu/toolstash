"use client";

import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  BarChart2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns2,
  Copy,
  Eraser,
  Globe,
  Loader2,
  RotateCcw,
  Rows2,
  Sparkles,
  Undo2,
  Upload,
  Zap,
} from "lucide-react";
import type { MonacoDiffEditor } from "@monaco-editor/react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { formatBytes, repairJson, validateJson } from "@/lib/json";
import {
  computeSemanticComparison,
  normalizeAndSortJson,
  SAMPLE_MODIFIED_JSON,
  SAMPLE_ORIGINAL_JSON,
} from "@/lib/jsonDiff";
import { cn } from "@/lib/utils";

const CodeDiffEditor = dynamic(
  () => import("@/components/CodeDiffEditor").then((m) => m.CodeDiffEditor),
  {
    ssr: false,
    loading: () => <div className="h-[520px] w-full animate-pulse bg-muted rounded-xl border" />,
  },
);

interface UndoState {
  original: string;
  modified: string;
  actionName: string;
}

export function JsonDiffTool() {
  const [original, setOriginal] = useState(SAMPLE_ORIGINAL_JSON);
  const [modified, setModified] = useState(SAMPLE_MODIFIED_JSON);
  const [renderSideBySide, setRenderSideBySide] = useState(true);
  const [undoState, setUndoState] = useState<UndoState | null>(null);
  const [actionNotification, setActionNotification] = useState<string | null>(null);

  // Monaco diff editor ref for navigation
  const diffEditorRef = useRef<MonacoDiffEditor | null>(null);
  const [diffStats, setDiffStats] = useState<{ identical: boolean; changesCount: number }>({
    identical: false,
    changesCount: 0,
  });

  // I/O: File upload refs
  const origFileInputRef = useRef<HTMLInputElement>(null);
  const modFileInputRef = useRef<HTMLInputElement>(null);

  // URL Fetch states for original
  const [origUrlInput, setOrigUrlInput] = useState("");
  const [isFetchingOrigUrl, setIsFetchingOrigUrl] = useState(false);
  const [origUrlError, setOrigUrlError] = useState<string | null>(null);
  const [isOrigUrlOpen, setIsOrigUrlOpen] = useState(false);

  // URL Fetch states for modified
  const [modUrlInput, setModUrlInput] = useState("");
  const [isFetchingModUrl, setIsFetchingModUrl] = useState(false);
  const [modUrlError, setModUrlError] = useState<string | null>(null);
  const [isModUrlOpen, setIsModUrlOpen] = useState(false);

  const { copy } = useCopyToClipboard();

  // Validations & Semantic Comparison
  const origValidation = useMemo(() => {
    if (original.trim() === "") return { isValid: false, isEmpty: true };
    return { ...validateJson(original), isEmpty: false };
  }, [original]);

  const modValidation = useMemo(() => {
    if (modified.trim() === "") return { isValid: false, isEmpty: true };
    return { ...validateJson(modified), isEmpty: false };
  }, [modified]);

  const semanticComparison = useMemo(() => {
    return computeSemanticComparison(original, modified);
  }, [original, modified]);

  // Size calculations
  const origByteSize = useMemo(() => {
    return typeof TextEncoder !== "undefined"
      ? new TextEncoder().encode(original).length
      : original.length;
  }, [original]);

  const modByteSize = useMemo(() => {
    return typeof TextEncoder !== "undefined"
      ? new TextEncoder().encode(modified).length
      : modified.length;
  }, [modified]);

  // Auto-Repair Previews
  const origRepairPreview = useMemo(() => {
    if (origValidation.isValid || origValidation.isEmpty) return null;
    return repairJson(original);
  }, [original, origValidation]);

  const modRepairPreview = useMemo(() => {
    if (modValidation.isValid || modValidation.isEmpty) return null;
    return repairJson(modified);
  }, [modified, modValidation]);

  // Actions
  const handleSwap = () => {
    setUndoState({ original, modified, actionName: "Paneller takas edildi (Swap)" });
    const temp = original;
    setOriginal(modified);
    setModified(temp);
    setActionNotification("Sol ve sağ paneller başarıyla yer değiştirildi.");
  };

  const handleNormalizeAndSort = () => {
    if (!origValidation.isValid || !modValidation.isValid) return;
    setUndoState({ original, modified, actionName: "Akıllı Normalizasyon (Sort Keys A-Z)" });

    const normOrig = normalizeAndSortJson(original, 2);
    const normMod = normalizeAndSortJson(modified, 2);

    if (normOrig.isValid && normOrig.data && normMod.isValid && normMod.data) {
      setOriginal(normOrig.data);
      setModified(normMod.data);
      setActionNotification("Her iki JSON'ın da anahtarları alfabetik (A-Z) dizildi ve formatlandı.");
    }
  };

  const handleLoadSample = () => {
    setUndoState({ original, modified, actionName: "Örnek veriler yüklendi" });
    setOriginal(SAMPLE_ORIGINAL_JSON);
    setModified(SAMPLE_MODIFIED_JSON);
    setActionNotification("Örnek JSON karşılaştırma verisi yüklendi.");
  };

  const handleClearAll = () => {
    setUndoState({ original, modified, actionName: "Tüm paneller temizlendi" });
    setOriginal("");
    setModified("");
    setActionNotification("Her iki panel de temizlendi.");
  };

  const handleUndo = () => {
    if (!undoState) return;
    setOriginal(undoState.original);
    setModified(undoState.modified);
    setActionNotification(`"${undoState.actionName}" işlemi geri alındı.`);
    setUndoState(null);
  };

  const handleRepairOriginal = () => {
    if (!origRepairPreview?.isValid || !origRepairPreview.repaired) return;
    setUndoState({ original, modified, actionName: "Orijinal JSON onarıldı" });
    setOriginal(origRepairPreview.repaired);
    setActionNotification("Sol paneldeki JSON sözdizimi başarıyla onarıldı.");
  };

  const handleRepairModified = () => {
    if (!modRepairPreview?.isValid || !modRepairPreview.repaired) return;
    setUndoState({ original, modified, actionName: "Değiştirilmiş JSON onarıldı" });
    setModified(modRepairPreview.repaired);
    setActionNotification("Sağ paneldeki JSON sözdizimi başarıyla onarıldı.");
  };

  // File Upload Handlers
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, target: "original" | "modified") => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === "string") {
        if (target === "original") {
          setOriginal(content);
          setActionNotification(`"${file.name}" sol panele yüklendi.`);
        } else {
          setModified(content);
          setActionNotification(`"${file.name}" sağ panele yüklendi.`);
        }
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // URL Fetch Handlers
  const handleFetchUrl = async (target: "original" | "modified") => {
    const url = target === "original" ? origUrlInput.trim() : modUrlInput.trim();
    if (!url) return;

    if (target === "original") {
      setIsFetchingOrigUrl(true);
      setOrigUrlError(null);
    } else {
      setIsFetchingModUrl(true);
      setModUrlError(null);
    }

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      const text = await res.text();

      if (target === "original") {
        setOriginal(text);
        setIsOrigUrlOpen(false);
        setOrigUrlInput("");
        setActionNotification("URL'den JSON verisi sol panele aktarıldı.");
      } else {
        setModified(text);
        setIsModUrlOpen(false);
        setModUrlInput("");
        setActionNotification("URL'den JSON verisi sağ panele aktarıldı.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Bağlantı alınamadı";
      if (target === "original") setOrigUrlError(msg);
      else setModUrlError(msg);
    } finally {
      if (target === "original") setIsFetchingOrigUrl(false);
      else setIsFetchingModUrl(false);
    }
  };

  // Monaco Navigation
  const handleNextDiff = () => {
    diffEditorRef.current?.goToDiff("next");
  };

  const handlePrevDiff = () => {
    diffEditorRef.current?.goToDiff("previous");
  };

  const isBothValid = origValidation.isValid && modValidation.isValid;
  const isIdentical = semanticComparison.isSemanticallyEqual || diffStats.identical;

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-4 px-4 py-6 sm:px-6">
      {/* 1. Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-sm">
              ⇄
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
              JSON Karşılaştırıcı
            </h1>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            İki JSON dosyası veya API çıktısı arasındaki semantik ve karakter düzeyindeki farkları anında tespit edin.
          </p>
        </div>

        {/* Global Action Notifications & Undo */}
        {actionNotification && (
          <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs text-foreground animate-in fade-in">
            <span>{actionNotification}</span>
            {undoState && (
              <button
                type="button"
                onClick={handleUndo}
                className="flex items-center gap-1 font-semibold text-primary hover:underline cursor-pointer"
              >
                <Undo2 className="size-3" />
                <span>Geri Al</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActionNotification(null)}
              className="text-muted-foreground hover:text-foreground text-xs ml-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* 2. Top Controls & Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-card p-3 shadow-2xs">
        {/* Sol Grup: Swap, Akıllı Sırala, Örnek Yükle */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleSwap}
            title="Sol ve sağ panelleri yer değiştir"
            className="h-8 gap-1.5 text-xs font-semibold cursor-pointer shadow-2xs border-border/80 hover:bg-muted"
          >
            <ArrowLeftRight className="size-3.5 text-primary" />
            <span>Yer Değiştir (Swap)</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            disabled={!isBothValid}
            onClick={handleNormalizeAndSort}
            title="Sıra farklarını yok edip gerçek veri farklarını görmek için iki tarafı da A'dan Z'ye sıralar ve formatlar"
            className="h-8 gap-1.5 text-xs font-semibold cursor-pointer shadow-2xs border-border/80 hover:bg-muted"
          >
            <Sparkles className="size-3.5 text-amber-500" />
            <span>Akıllı Sırala (A-Z)</span>
          </Button>

          {undoState && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleUndo}
              title={undoState.actionName}
              className="h-8 gap-1.5 text-xs font-semibold cursor-pointer border-border/80 text-primary hover:bg-primary/10"
            >
              <RotateCcw className="size-3.5" />
              <span>Geri Al</span>
            </Button>
          )}
        </div>

        {/* Sağ Grup: Görünüm Seçici, Fark Gezinme ve Temizle */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Farklarda Gezin Butonları */}
          <div className="flex items-center gap-1 border-r border-border/70 pr-2">
            <button
              type="button"
              onClick={handlePrevDiff}
              title="Önceki farka git"
              className="flex size-7 items-center justify-center rounded-md border border-border/80 bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
            >
              <ChevronUp className="size-4" />
            </button>
            <button
              type="button"
              onClick={handleNextDiff}
              title="Sonraki farka git"
              className="flex size-7 items-center justify-center rounded-md border border-border/80 bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
            >
              <ChevronDown className="size-4" />
            </button>
          </div>

          {/* Görünüm Modu: Yan Yana vs Satır İçi */}
          <div className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setRenderSideBySide(true)}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                renderSideBySide
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Columns2 className="size-3.5" />
              <span>Yan Yana</span>
            </button>
            <button
              type="button"
              onClick={() => setRenderSideBySide(false)}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                !renderSideBySide
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Rows2 className="size-3.5" />
              <span>Satır İçi</span>
            </button>
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={handleLoadSample}
            className="h-8 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Örnekleri Yükle
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={handleClearAll}
            className="h-8 text-xs font-medium text-destructive hover:bg-destructive/10 cursor-pointer"
          >
            <Eraser className="size-3.5 mr-1" />
            Temizle
          </Button>
        </div>
      </div>

      {/* 3. Panel Header Strip (Sol & Sağ Araçları) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Sol Panel Araç Çubuğu */}
        <div className="flex items-center justify-between rounded-t-xl border border-b-0 border-border bg-muted/25 px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-foreground">ORİJİNAL (SOL)</span>
            <span className="text-[11px] text-muted-foreground">
              {formatBytes(origByteSize)}
            </span>
            {origValidation.isEmpty ? (
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10.5px] text-muted-foreground">
                Boş
              </span>
            ) : origValidation.isValid ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-3" />
                <span>Geçerli</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-destructive">
                <AlertCircle className="size-3" />
                <span>Hatalı</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {origRepairPreview?.isValid && (
              <button
                type="button"
                onClick={handleRepairOriginal}
                className="flex items-center gap-1 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer border border-amber-500/30"
              >
                <Zap className="size-3" />
                <span>Hemen Onar</span>
              </button>
            )}

            <input
              ref={origFileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => handleFileUpload(e, "original")}
            />
            <button
              type="button"
              onClick={() => origFileInputRef.current?.click()}
              title="Dosya yükle (.json)"
              className="flex items-center gap-1 rounded px-1.5 py-1 text-[11.5px] text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
            >
              <Upload className="size-3" />
              <span className="hidden sm:inline">Yükle</span>
            </button>

            {/* URL Popover Sol */}
            <Popover open={isOrigUrlOpen} onOpenChange={setIsOrigUrlOpen}>
              <PopoverTrigger
                render={
                  <button
                    type="button"
                    title="URL'den JSON yükle"
                    className="flex items-center gap-1 rounded px-1.5 py-1 text-[11.5px] text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                  >
                    <Globe className="size-3" />
                    <span className="hidden sm:inline">URL</span>
                  </button>
                }
              />
              <PopoverContent className="w-80 p-3 shadow-xl">
                <div className="space-y-2">
                  <p className="text-xs font-semibold">URL'den JSON Getir (Sol)</p>
                  <input
                    type="url"
                    value={origUrlInput}
                    onChange={(e) => setOrigUrlInput(e.target.value)}
                    placeholder="https://api.example.com/data.json"
                    className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs outline-hidden focus:border-primary"
                  />
                  {origUrlError && (
                    <p className="text-[11px] text-destructive">{origUrlError}</p>
                  )}
                  <Button
                    size="sm"
                    disabled={isFetchingOrigUrl || !origUrlInput.trim()}
                    onClick={() => handleFetchUrl("original")}
                    className="w-full text-xs font-semibold cursor-pointer"
                  >
                    {isFetchingOrigUrl ? (
                      <Loader2 className="size-3.5 animate-spin mr-1" />
                    ) : null}
                    <span>Getir ve Yükle</span>
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {/* Sağ Panel Araç Çubuğu */}
        <div className="flex items-center justify-between rounded-t-xl border border-b-0 border-border bg-muted/25 px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-foreground">DEĞİŞTİRİLMİŞ (SAĞ)</span>
            <span className="text-[11px] text-muted-foreground">
              {formatBytes(modByteSize)}
            </span>
            {modValidation.isEmpty ? (
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10.5px] text-muted-foreground">
                Boş
              </span>
            ) : modValidation.isValid ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-3" />
                <span>Geçerli</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-destructive">
                <AlertCircle className="size-3" />
                <span>Hatalı</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {modRepairPreview?.isValid && (
              <button
                type="button"
                onClick={handleRepairModified}
                className="flex items-center gap-1 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer border border-amber-500/30"
              >
                <Zap className="size-3" />
                <span>Hemen Onar</span>
              </button>
            )}

            <input
              ref={modFileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => handleFileUpload(e, "modified")}
            />
            <button
              type="button"
              onClick={() => modFileInputRef.current?.click()}
              title="Dosya yükle (.json)"
              className="flex items-center gap-1 rounded px-1.5 py-1 text-[11.5px] text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
            >
              <Upload className="size-3" />
              <span className="hidden sm:inline">Yükle</span>
            </button>

            {/* URL Popover Sağ */}
            <Popover open={isModUrlOpen} onOpenChange={setIsModUrlOpen}>
              <PopoverTrigger
                render={
                  <button
                    type="button"
                    title="URL'den JSON yükle"
                    className="flex items-center gap-1 rounded px-1.5 py-1 text-[11.5px] text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                  >
                    <Globe className="size-3" />
                    <span className="hidden sm:inline">URL</span>
                  </button>
                }
              />
              <PopoverContent className="w-80 p-3 shadow-xl">
                <div className="space-y-2">
                  <p className="text-xs font-semibold">URL'den JSON Getir (Sağ)</p>
                  <input
                    type="url"
                    value={modUrlInput}
                    onChange={(e) => setModUrlInput(e.target.value)}
                    placeholder="https://api.example.com/v2.json"
                    className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs outline-hidden focus:border-primary"
                  />
                  {modUrlError && (
                    <p className="text-[11px] text-destructive">{modUrlError}</p>
                  )}
                  <Button
                    size="sm"
                    disabled={isFetchingModUrl || !modUrlInput.trim()}
                    onClick={() => handleFetchUrl("modified")}
                    className="w-full text-xs font-semibold cursor-pointer"
                  >
                    {isFetchingModUrl ? (
                      <Loader2 className="size-3.5 animate-spin mr-1" />
                    ) : null}
                    <span>Getir ve Yükle</span>
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </div>

      {/* 4. Main Monaco Diff Editor Container */}
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <CodeDiffEditor
          original={original}
          modified={modified}
          onOriginalChange={setOriginal}
          onModifiedChange={setModified}
          language="json"
          renderSideBySide={renderSideBySide}
          height="540px"
          onMount={(editor) => {
            diffEditorRef.current = editor;
          }}
          onDiffUpdate={setDiffStats}
        />
      </div>

      {/* 5. Alt Fark Özeti ve Durum Şeridi */}
      {isIdentical ? (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300 animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="size-5 text-emerald-500 shrink-0" />
            <div>
              <p className="font-bold text-sm">JSON Verileri Birebir Aynı</p>
              <p className="text-xs opacity-90">
                Sol ve sağ panellerdeki JSON verileri semantik ve yapısal olarak tamamen eşleşmektedir. Fark bulunamadı.
              </p>
            </div>
          </div>
          <span className="font-mono text-xs font-semibold opacity-75">0 fark</span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-xs shadow-2xs">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <BarChart2 className="size-4 text-primary" />
              <span>Fark Özeti:</span>
            </div>

            <div className="flex items-center gap-2 text-muted-foreground">
              <span>
                Sol: <strong className="text-foreground font-semibold">{semanticComparison.originalKeyCount}</strong> anahtar
              </span>
              <span>•</span>
              <span>
                Sağ: <strong className="text-foreground font-semibold">{semanticComparison.modifiedKeyCount}</strong> anahtar
              </span>
              <span>•</span>
              <span className="font-mono text-amber-600 dark:text-amber-400 font-semibold">
                {diffStats.changesCount > 0 ? `${diffStats.changesCount} fark alanı tespit edildi` : "Farklar inceleniyor"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => copy(modified)}
              className="flex items-center gap-1 rounded-md border border-border bg-muted/50 hover:bg-muted px-2.5 py-1 text-xs font-semibold text-foreground transition-colors cursor-pointer"
              title="Sağ paneldeki değiştirilmiş JSON'ı panoya kopyala"
            >
              <Copy className="size-3.5" />
              <span>Değiştirileni Kopyala</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
