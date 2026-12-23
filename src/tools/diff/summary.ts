/** The counts of a comparison in words, for the status bar and the report. */
import { fill, formatNumber, type Lang } from "@/lib/i18n";

import type { Counts, Mark } from "./engine/rows";
import type { DiffStrings } from "./strings";

export const SIGN: Record<Mark, [sign: string, colour: string]> = {
  add: ["+", "text-success"],
  rem: ["−", "text-error"],
  chg: ["~", "text-warning"],
  mov: ["↕", "text-ink-secondary"],
};

export const TINT: Record<Mark, string> = {
  add: "bg-success-soft",
  rem: "bg-error-soft",
  chg: "bg-warning-soft",
  mov: "bg-surface-sunken",
};

/** Only the kinds that occur */
export function summarise(counts: Counts, t: DiffStrings, lang: Lang) {
  const items: [mark: Mark, n: number, template: string][] = [
    ["add", counts.added, t.addedN],
    ["rem", counts.removed, t.removedN],
    ["chg", counts.changed, counts.types ? t.changedTypesN : t.changedN],
    ["mov", counts.moved, t.movedN],
  ];
  return items
    .filter(([, n]) => n > 0)
    .map(([mark, n, template]) => ({
      mark,
      n: formatNumber(lang, n),
      text: fill(template, {
        n: formatNumber(lang, n),
        types: formatNumber(lang, counts.types),
      }),
    }));
}
