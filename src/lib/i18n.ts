export type Lang = "en" | "tr";

export type Localized = Record<Lang, string>;

/** Replaces {name} placeholders */
export const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));

const formats = new Map<string, Intl.NumberFormat>();

export function formatNumber(lang: Lang, value: number, digits = 0): string {
  const key = `${lang}:${digits}`;
  let format = formats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(lang, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    formats.set(key, format);
  }
  return format.format(value);
}

export function formatBytes(lang: Lang, bytes: number): string {
  if (bytes < 100) return `${formatNumber(lang, bytes)} B`;
  const kb = bytes / 1024;
  return kb < 1024 ? `${formatNumber(lang, kb, 1)} KB` : `${formatNumber(lang, kb / 1024, 1)} MB`;
}
