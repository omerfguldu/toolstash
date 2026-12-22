import { CheckIcon, CircleAlertIcon, TriangleAlertIcon } from "lucide-react";

import { StatusBadge, StatusBar as Bar } from "@/components/StatusBar";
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
    <Bar>
      {error ? (
        <span className="flex items-center gap-1.5 text-error">
          <CircleAlertIcon className="size-3.5" />
          {fill(t.location, { line: error.line, column: error.column })}
        </span>
      ) : (
        stats && (
          <>
            <StatusBadge tone="success" icon={CheckIcon}>
              {t.valid}
            </StatusBadge>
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
    </Bar>
  );
}
