/** Base64 over bytes, forgiving about what it reads: both alphabets, no padding, line breaks */

export type Base64Problem = { error: "alphabet"; at: number } | { error: "length" };

export function encodeBase64(bytes: Uint8Array, urlSafe = false): string {
  let binary = "";
  // In chunks, because spreading a large array into one call overflows the stack
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  const encoded = btoa(binary);
  return urlSafe ? encoded.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "") : encoded;
}

export function decodeBase64(text: string): Uint8Array | Base64Problem {
  // Padding may only close the text
  const bad = /[^A-Za-z0-9+/_\-=\s]|=(?![=\s]*$)/.exec(text);
  if (bad) return { error: "alphabet", at: bad.index };
  const clean = text
    .replace(/[\s=]+/g, "")
    .replaceAll("-", "+")
    .replaceAll("_", "/");
  if (clean.length % 4 === 1) return { error: "length" };
  const binary = atob(clean);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

/** The bytes as text, or null when they are not UTF-8 */
export function utf8(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return null;
  }
}
