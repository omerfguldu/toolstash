import { CheckIcon, CircleAlertIcon, TriangleAlertIcon } from "lucide-react";

import { fill, formatBytes, formatNumber, type Lang } from "@/lib/i18n";

import type { JsonError, Stats } from "../engine/process";
import type { JsonStrings } from "../strings";

interface Props {
  stats: Stats | null;
  error: JsonError | null;
  large: boolean;
  lang: Lang;
  t: JsonStrings;
}

export function StatusBar({ stats, error, large, lang, t }: Props) {
  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 px-4 type-caption whitespace-nowrap text-ink-muted">
      {error ? (
        <span className="flex items-center gap-1.5 text-error">
          <CircleAlertIcon className="size-3.5" />
          {fill(t.location, { line: error.line, column: error.column })}
        </span>
      ) : (
        stats && (
          <>
            <span className="flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-ink">
              <CheckIcon className="size-3 text-success" />
              {t.valid}
            </span>
            {large && (
              <span className="flex items-center gap-1 text-warning max-sm:hidden">
                <TriangleAlertIcon className="size-3.5" />
                {t.largeNote}
              </span>
            )}
            <span>{fill(t.size, { value: formatBytes(lang, stats.size) })}</span>
            <span>{fill(t.minified, { value: formatBytes(lang, stats.minSize) })}</span>
            <span>
              {stats.keys === 1 ? t.key1 : fill(t.keys, { n: formatNumber(lang, stats.keys) })}
            </span>
            <span className="max-sm:hidden">{fill(t.depth, { n: stats.depth })}</span>
          </>
        )
      )}
      <span className="ml-auto max-sm:hidden">UTF-8</span>
    </footer>
  );
}
