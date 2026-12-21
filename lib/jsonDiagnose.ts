export interface JsonDiagnosis {
  /** Offset of the first offending character (or the end of the text). */
  pos: number;
  reason: string;
}

class Fail {
  constructor(
    readonly pos: number,
    readonly reason: string,
  ) {}
}

const END = "Veri beklenmedik şekilde sona erdi — kapanış parantezi ya da tırnağı eksik olabilir";
const JS_LITERALS = new Set(["None", "True", "False", "undefined", "NaN", "Infinity"]);

/**
 * Finds the first syntax error in a JSON text and says what is wrong, in plain Turkish.
 * Browsers disagree on `JSON.parse` messages and sometimes omit the position entirely, so the
 * location and the reason come from this strict RFC 8259 reader instead. Returns null for valid
 * text (and for pathologically deep nesting, where the caller falls back to the engine's message).
 */
export function diagnoseJson(text: string): JsonDiagnosis | null {
  const n = text.length;
  let i = 0;

  const fail = (pos: number, reason: string): never => {
    throw new Fail(pos, reason);
  };
  const ws = () => {
    while (i < n) {
      const c = text.charCodeAt(i);
      if (c !== 32 && c !== 9 && c !== 10 && c !== 13) break;
      i++;
    }
  };
  const wordAt = (at: number) => /^[A-Za-z_$][\w$]*/.exec(text.slice(at, at + 40))?.[0] ?? "";
  const isWordStart = (c: string) => /[A-Za-z_$]/.test(c);

  /** Explains an unexpected character where a value is required. */
  const badValue = (): never => {
    if (i >= n) return fail(n, END);
    const c = text[i];
    if (c === "}" || c === "]") return fail(i, "Değer eksik");
    if (c === "'") return fail(i, "Metinler çift tırnakla yazılmalı — tek tırnak geçersiz");
    if (c === "/") return fail(i, "Yorumlara izin yok");
    if (c === "," || c === ":") return fail(i, `Değer bekleniyordu, '${c}' bulundu`);
    if (isWordStart(c)) {
      const w = wordAt(i);
      return JS_LITERALS.has(w)
        ? fail(i, `'${w}' geçerli bir JSON sabiti değil — null, true ya da false kullanın`)
        : fail(i, `Beklenmeyen sözcük '${w}' — metinler çift tırnak içinde olmalı`);
    }
    return fail(i, `Beklenmeyen karakter '${c}'`);
  };

  const readString = () => {
    const start = i;
    i++;
    while (i < n) {
      const c = text.charCodeAt(i);
      if (c === 34) {
        i++;
        return;
      }
      if (c < 0x20) return fail(i, "Metin içinde satır sonu ya da denetim karakteri olamaz — \\n kullanın");
      if (c === 92) {
        const e = text[i + 1];
        if (e === undefined) break;
        if (e === "u") {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) return fail(i, "Geçersiz kaçış dizisi: \\u'den sonra 4 onaltılık rakam gerekir");
          i += 6;
        } else if ('"\\/bfnrt'.includes(e)) i += 2;
        else return fail(i, `Geçersiz kaçış dizisi '\\${e}'`);
      } else i++;
    }
    return fail(start, "Metin kapatılmamış — kapanış tırnağı eksik");
  };

  const readNumber = () => {
    const rest = text.slice(i, i + 80);
    const m = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(rest);
    if (!m) {
      if (rest[0] === "+") return fail(i, "Sayılar '+' ile başlayamaz");
      if (rest[0] === ".") return fail(i, "Sayılar '.' ile başlayamaz — önüne 0 yazın");
      return fail(i, "Sayı eksik ya da geçersiz");
    }
    const next = rest[m[0].length];
    if (next === ".") return fail(i + m[0].length + 1, "Ondalık noktadan sonra rakam gerekir");
    if (next !== undefined && /\d/.test(next)) return fail(i + m[0].length, "Sayılar 0 ile başlayamaz");
    if (next === "e" || next === "E") return fail(i + m[0].length + 1, "Üstten sonra rakam gerekir");
    i += m[0].length;
  };

  const readValue = (): void => {
    ws();
    if (i >= n) return fail(n, END);
    const c = text[i];
    if (c === "{") return readObject();
    if (c === "[") return readArray();
    if (c === '"') return readString();
    if (c === "-" || (c >= "0" && c <= "9") || c === "+" || c === ".") return readNumber();
    const literal = c === "t" ? "true" : c === "f" ? "false" : c === "n" ? "null" : "";
    if (!literal || !text.startsWith(literal, i)) return badValue();
    // "trueish" is a word, not the literal true
    if (i + literal.length < n && /[\w$]/.test(text[i + literal.length]))
      return fail(i, `Beklenmeyen sözcük '${wordAt(i)}' — metinler çift tırnak içinde olmalı`);
    i += literal.length;
  };

  const afterValue = (close: "}" | "]"): "," | "close" => {
    ws();
    if (i >= n) return fail(n, END);
    const c = text[i];
    if (c === ",") return ",";
    if (c === close) return "close";
    if (c === '"' || c === "'" || c === "{" || c === "[" || c === "-" || (c >= "0" && c <= "9") || isWordStart(c))
      return fail(i, "İki değer arasında virgül eksik");
    if (c === "/") return fail(i, "Yorumlara izin yok");
    if (c === "}" || c === "]") return fail(i, `'${close}' bekleniyordu, '${c}' bulundu — parantezler eşleşmiyor`);
    return fail(i, `Virgül ya da '${close}' bekleniyor`);
  };

  function readArray(): void {
    i++;
    ws();
    if (text[i] === "]") {
      i++;
      return;
    }
    for (;;) {
      readValue();
      if (afterValue("]") === "close") {
        i++;
        return;
      }
      i++; // comma
      ws();
      if (i < n && text[i] === "]") return fail(i, "Sondaki fazla virgül");
    }
  }

  function readObject(): void {
    i++;
    ws();
    if (text[i] === "}") {
      i++;
      return;
    }
    let afterComma = false;
    for (;;) {
      ws();
      if (i >= n) return fail(n, END);
      const c = text[i];
      if (c === "}") return fail(i, afterComma ? "Sondaki fazla virgül" : "Anahtar bekleniyordu");
      if (c !== '"') {
        if (c === "'") return fail(i, "Anahtarlar çift tırnak içinde olmalı — tek tırnak geçersiz");
        if (isWordStart(c) || (c >= "0" && c <= "9")) return fail(i, "Anahtarlar çift tırnak içinde olmalı");
        return fail(i, `Anahtar bekleniyordu (çift tırnaklı metin), '${c}' bulundu`);
      }
      readString();
      ws();
      if (i >= n) return fail(n, END);
      if (text[i] !== ":") return fail(i, "Anahtardan sonra ':' bekleniyor");
      i++;
      readValue();
      if (afterValue("}") === "close") {
        i++;
        return;
      }
      i++; // comma
      afterComma = true;
    }
  }

  try {
    readValue();
    ws();
    if (i < n) return { pos: i, reason: `JSON değerinden sonra fazladan içerik var: '${text[i]}'` };
    return null;
  } catch (e) {
    if (e instanceof Fail) return { pos: e.pos, reason: e.reason };
    if (e instanceof RangeError) return null;
    throw e;
  }
}
