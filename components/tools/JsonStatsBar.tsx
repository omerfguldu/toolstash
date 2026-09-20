"use client";

import { useMemo } from "react";
import {
  BarChart2,
  Check,
  Copy,
  FileCode2,
  Layers,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { formatBytes, type JsonStats } from "@/lib/json";
import { cn } from "@/lib/utils";

interface JsonStatsBarProps {
  stats: JsonStats;
  isValid: boolean;
  isEmpty: boolean;
}

interface TypeDistributionItem {
  key: string;
  label: string;
  count: number;
  percentage: number;
  colorClass: string;
  dotColorClass: string;
}

export function JsonStatsBar({ stats, isValid, isEmpty }: JsonStatsBarProps) {
  const { copied, copy } = useCopyToClipboard();

  const typeDistribution = useMemo<TypeDistributionItem[]>(() => {
    if (!isValid || isEmpty) return [];
    const total =
      stats.stringCount +
      stats.numberCount +
      stats.booleanCount +
      stats.nullCount +
      stats.objectCount +
      stats.arrayCount;

    if (total === 0) return [];

    const raw = [
      {
        key: "string",
        label: "Metin (String)",
        count: stats.stringCount,
        colorClass: "bg-emerald-500",
        dotColorClass: "bg-emerald-500",
      },
      {
        key: "number",
        label: "Sayı (Number)",
        count: stats.numberCount,
        colorClass: "bg-sky-500",
        dotColorClass: "bg-sky-500",
      },
      {
        key: "boolean",
        label: "Mantıksal (Boolean)",
        count: stats.booleanCount,
        colorClass: "bg-purple-500",
        dotColorClass: "bg-purple-500",
      },
      {
        key: "object",
        label: "Nesne (Object)",
        count: stats.objectCount,
        colorClass: "bg-amber-500",
        dotColorClass: "bg-amber-500",
      },
      {
        key: "array",
        label: "Dizi (Array)",
        count: stats.arrayCount,
        colorClass: "bg-indigo-500",
        dotColorClass: "bg-indigo-500",
      },
      {
        key: "null",
        label: "Null",
        count: stats.nullCount,
        colorClass: "bg-rose-400",
        dotColorClass: "bg-rose-400",
      },
    ];

    return raw
      .filter((item) => item.count > 0)
      .map((item) => ({
        key: item.key,
        label: item.label,
        count: item.count,
        colorClass: item.colorClass,
        dotColorClass: item.dotColorClass,
        percentage: Math.round((item.count / total) * 100),
      }));
  }, [stats, isValid, isEmpty]);

  const handleCopyReport = () => {
    const report = [
      "### 📊 JSON İstatistik Raporu",
      `- **Ham Boyut:** ${formatBytes(stats.byteSize)} (${stats.charCount} karakter, ${stats.lineCount} satır)`,
      stats.minifiedSize
        ? `- **Sıkıştırılmış Boyut:** ${formatBytes(stats.minifiedSize)}`
        : null,
      stats.savingsPercent && stats.savingsPercent > 0
        ? `- **Sıkıştırma Tasarrufu:** -%${stats.savingsPercent} (${formatBytes(stats.savingsBytes || 0)} kazanç)`
        : null,
      `- **Toplam Düğüm (Nodes):** ${stats.totalNodes}`,
      `- **Toplam Anahtar (Keys):** ${stats.totalKeys}`,
      `- **Maksimum Derinlik (Max Depth):** ${stats.maxDepth} seviye`,
      "- **Değer Dağılımı:**",
      `  - Nesneler (Objects): ${stats.objectCount}`,
      `  - Diziler (Arrays): ${stats.arrayCount}`,
      `  - Metinler (Strings): ${stats.stringCount}`,
      `  - Sayılar (Numbers): ${stats.numberCount}`,
      `  - Mantıksal (Booleans): ${stats.booleanCount}`,
      `  - Null Değerler: ${stats.nullCount}`,
    ]
      .filter(Boolean)
      .join("\n");

    copy(report);
  };

  if (isEmpty) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-3.5 py-2 text-xs text-muted-foreground transition-all">
        <div className="flex items-center gap-2">
          <FileCode2 className="size-3.5 opacity-60" />
          <span>Veri bekleniyor • 0 B • 0 satır</span>
        </div>
        <span className="text-[11px] opacity-70">JSON Suite Analizi</span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-border/80 bg-card px-3.5 py-2 text-xs shadow-2xs transition-all">
      {/* Sol: Boyut ve Tasarruf Rozetleri */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 font-medium text-foreground">
          <FileCode2 className="size-3.5 text-primary" />
          <span className="font-semibold">{formatBytes(stats.byteSize)}</span>
          <span className="text-muted-foreground font-normal">
            ({stats.charCount} krt, {stats.lineCount} satır)
          </span>
        </div>

        {isValid && stats.savingsPercent !== undefined && stats.savingsPercent > 0 && (
          <span
            data-testid="stats-savings-badge"
            className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"
            title={`Sıkıştırma ile ${formatBytes(stats.savingsBytes || 0)} (${stats.savingsPercent}%) boyut tasarrufu elde edilir`}
          >
            <Zap className="size-3" />
            <span>-%{stats.savingsPercent} tasarruf</span>
          </span>
        )}

        {!isValid && (
          <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[11px] font-medium text-destructive">
            Sözdizimi hatası
          </span>
        )}
      </div>

      {/* Sağ: Yapısal Düğüm, Derinlik ve Detaylı Analiz Popover'ı */}
      {isValid && (
        <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
          <div className="hidden sm:flex items-center gap-2 text-[11.5px]">
            <span className="flex items-center gap-1" title="Toplam düğüm sayısı">
              <Layers className="size-3" />
              <strong className="font-semibold text-foreground">{stats.totalNodes}</strong> düğüm
            </span>
            <span>•</span>
            <span title="En derin hiyerarşi seviyesi">
              <strong className="font-semibold text-foreground">{stats.maxDepth}</strong> seviye derinlik
            </span>
            <span>•</span>
            <span>
              <strong className="font-semibold text-foreground">{stats.objectCount}</strong> nesne,{" "}
              <strong className="font-semibold text-foreground">{stats.arrayCount}</strong> dizi
            </span>
          </div>

          <Popover>
            <PopoverTrigger
              render={
                <button
                  type="button"
                  data-testid="stats-details-trigger"
                  className="flex items-center gap-1.5 rounded-md border border-border/80 bg-muted/50 hover:bg-muted px-2.5 py-1 text-xs font-semibold text-foreground hover:text-primary transition-colors cursor-pointer shadow-2xs"
                  title="Detaylı JSON analiz ve istatistik kartını aç"
                >
                  <BarChart2 className="size-3.5 text-primary" />
                  <span>Detaylı Analiz</span>
                </button>
              }
            />
            <PopoverContent
              align="end"
              sideOffset={8}
              className="w-80 sm:w-96 p-3.5 shadow-xl border-border/90 bg-card/98 backdrop-blur-md"
            >
              <PopoverHeader className="border-b border-border/60 pb-2.5">
                <div className="flex items-center justify-between">
                  <PopoverTitle className="flex items-center gap-2 text-xs font-bold text-foreground">
                    <BarChart2 className="size-4 text-primary" />
                    <span>JSON Veri Analizi & Dağılımı</span>
                  </PopoverTitle>
                  <span className="text-[10.5px] font-medium text-muted-foreground">
                    {stats.totalNodes} toplam eleman
                  </span>
                </div>
              </PopoverHeader>

              <div className="space-y-3.5 pt-1 text-xs">
                {/* 1. Görsel Tip Dağılım Çubuğu */}
                <div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground mb-1.5">
                    <span>Tip Dağılımı</span>
                    <span>{typeDistribution.length} farklı tip</span>
                  </div>
                  <div
                    data-testid="type-distribution-bar"
                    className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted/60"
                  >
                    {typeDistribution.map((item) => (
                      <div
                        key={item.key}
                        style={{ width: `${item.percentage}%` }}
                        className={cn(item.colorClass, "h-full transition-all")}
                        title={`${item.label}: ${item.count} adet (%${item.percentage})`}
                      />
                    ))}
                  </div>
                  {/* Legend Grid */}
                  <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
                    {typeDistribution.map((item) => (
                      <div key={item.key} className="flex items-center justify-between pr-1">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className={cn("size-2 rounded-full shrink-0", item.dotColorClass)} />
                          <span className="text-muted-foreground truncate">{item.label}</span>
                        </div>
                        <span className="font-mono font-semibold text-foreground">
                          {item.count}{" "}
                          <span className="text-[10px] text-muted-foreground font-normal">
                            (%{item.percentage})
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Boyut Kıyaslaması */}
                <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
                  <div className="text-[11px] font-semibold text-muted-foreground mb-2 flex items-center justify-between">
                    <span>Boyut Kıyaslaması</span>
                    {stats.savingsPercent !== undefined && stats.savingsPercent > 0 && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                        -%{stats.savingsPercent} sıkıştırma kazancı
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                    <div className="rounded bg-card/70 p-1.5 border border-border/40">
                      <span className="text-[10px] text-muted-foreground block">Ham</span>
                      <strong className="font-mono font-bold text-foreground text-xs">
                        {formatBytes(stats.byteSize)}
                      </strong>
                    </div>
                    <div className="rounded bg-card/70 p-1.5 border border-border/40">
                      <span className="text-[10px] text-muted-foreground block">Formatlı</span>
                      <strong className="font-mono font-bold text-foreground text-xs">
                        {stats.formattedSize ? formatBytes(stats.formattedSize) : "-"}
                      </strong>
                    </div>
                    <div className="rounded bg-card/70 p-1.5 border border-border/40">
                      <span className="text-[10px] text-muted-foreground block">Sıkıştırılmış</span>
                      <strong className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs">
                        {stats.minifiedSize ? formatBytes(stats.minifiedSize) : "-"}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* 3. Hiyerarşik Metrikler */}
                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="rounded-md border border-border/60 bg-card p-2">
                    <span className="text-[10px] text-muted-foreground block">Maks Derinlik</span>
                    <strong className="font-bold text-foreground text-sm">{stats.maxDepth}</strong>
                    <span className="text-[9.5px] text-muted-foreground block">seviye</span>
                  </div>
                  <div className="rounded-md border border-border/60 bg-card p-2">
                    <span className="text-[10px] text-muted-foreground block">Toplam Anahtar</span>
                    <strong className="font-bold text-foreground text-sm">{stats.totalKeys}</strong>
                    <span className="text-[9.5px] text-muted-foreground block">anahtar</span>
                  </div>
                  <div className="rounded-md border border-border/60 bg-card p-2">
                    <span className="text-[10px] text-muted-foreground block">Toplam Düğüm</span>
                    <strong className="font-bold text-foreground text-sm">{stats.totalNodes}</strong>
                    <span className="text-[9.5px] text-muted-foreground block">öğe</span>
                  </div>
                </div>

                {/* 4. Raporu Kopyala Butonu */}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopyReport}
                  className="w-full gap-1.5 text-xs font-semibold cursor-pointer border-border hover:bg-muted"
                >
                  {copied ? (
                    <>
                      <Check className="size-3.5 text-emerald-500" />
                      <span>Rapor Kopyalandı!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5" />
                      <span>İstatistik Raporunu Kopyala</span>
                    </>
                  )}
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      )}
    </div>
  );
}
