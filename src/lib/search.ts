/**
 * Command search that works without Turkish letters: "siralama" finds "sırala",
 * "turkce" finds "Türkçe".
 */

/** ı and İ are mapped by hand because plain lower-casing misses them. */
export const fold = (text: string) =>
  text
    .replace(/[ıİI]/g, "i")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "");

/**
 * A typed word also matches a shorter word plus a grammatical ending: "siralama" finds "sirala".
 * Only real endings count, so "jsonpath" does not find "JSON".
 */
const ENDINGS = /^(ma|me|mak|mek|lar|ler|ing|s)$/;
const extendsWord = (typed: string, word: string) =>
  word.length >= 3 && typed.startsWith(word) && ENDINGS.test(typed.slice(word.length));

/** 0 when the command does not match; higher is closer. */
export function score(labels: string[], query: string): number {
  const wanted = fold(query).split(/\s+/).filter(Boolean);
  if (!wanted.length) return 1;
  const hay = fold(labels.join(" "));
  const words = hay.split(/[\s,]+/);
  if (wanted.every((q) => words.includes(q))) return 1;
  if (wanted.every((q) => words.some((w) => w.startsWith(q)))) return 0.8;
  if (wanted.every((q) => hay.includes(q))) return 0.6;
  if (wanted.every((q) => hay.includes(q) || words.some((w) => extendsWord(q, w)))) return 0.3;
  return 0;
}
