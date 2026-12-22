import { decodeBase64, utf8 } from "../../../lib/base64.ts";
import { joinLines, toLines } from "../../../lib/json/format.ts";
import { readJson } from "../../../lib/json/tokens.ts";

export type Claim = "iat" | "nbf" | "exp";

export interface Time {
  claim: Claim;
  /** Milliseconds since 1970 */
  at: number;
}

export type JwtError = "parts" | "encrypted" | "header" | "payload";

export type Decoded =
  | {
      ok: true;
      /** Header and payload as one document, numbers exactly as written */
      text: string;
      payload: string;
      algorithm: string | null;
      times: Time[];
    }
  | { ok: false; error: JwtError };

/** What people actually paste: quotes, a Bearer prefix, a token wrapped over lines */
export const cleanToken = (input: string) =>
  input
    .trim()
    .replace(/^(?:authorization:\s*)?bearer\s+/i, "")
    .replace(/^["']+|["',;]+$/g, "")
    .replace(/\s+/g, "");

/** The JSON object in one part, both as written and parsed */
function readPart(part: string) {
  const bytes = decodeBase64(part);
  if ("error" in bytes) return null;
  const source = utf8(bytes);
  if (source === null || !source.trimStart().startsWith("{") || !readJson(source).ok) return null;
  return { source, value: JSON.parse(source) as Record<string, unknown> };
}

const pretty = (source: string) => {
  const parsed = readJson(source);
  return parsed.ok ? joinLines(toLines(parsed.toks), "  ") : source;
};

export function decodeJwt(input: string): Decoded {
  const parts = cleanToken(input).split(".");
  // Five parts is an encrypted token (JWE): its contents cannot be read without the key
  if (parts.length === 5) return { ok: false, error: "encrypted" };
  if (parts.length !== 3 || !parts[0] || !parts[1]) return { ok: false, error: "parts" };

  const header = readPart(parts[0]);
  if (!header) return { ok: false, error: "header" };
  const payload = readPart(parts[1]);
  if (!payload) return { ok: false, error: "payload" };

  const times: Time[] = [];
  for (const claim of ["iat", "nbf", "exp"] as const) {
    const seconds = payload.value[claim];
    // 8.64e15 is the furthest a Date can reach
    if (typeof seconds === "number" && Math.abs(seconds * 1000) <= 8.64e15) {
      times.push({ claim, at: seconds * 1000 });
    }
  }

  const algorithm = header.value.alg;
  return {
    ok: true,
    text: pretty(`{"header":${header.source},"payload":${payload.source}}`),
    payload: pretty(payload.source),
    algorithm: typeof algorithm === "string" ? algorithm : null,
    times,
  };
}

export type Status = "expired" | "notYet" | "active" | "noExpiry";

export function statusOf(times: Time[], now: number): Status {
  const at = (claim: Claim) => times.find((time) => time.claim === claim)?.at;
  const expires = at("exp");
  if (expires !== undefined && now >= expires) return "expired";
  if ((at("nbf") ?? 0) > now) return "notYet";
  return expires === undefined ? "noExpiry" : "active";
}

const UNITS = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
  ["second", 1],
] as const;

/** "in 3 days", "2 hours ago": the largest unit that fits */
export function relativeTime(lang: string, at: number, now: number): string {
  const seconds = (at - now) / 1000;
  const [unit, size] = UNITS.find(([, size]) => Math.abs(seconds) >= size) ?? UNITS.at(-1)!;
  return new Intl.RelativeTimeFormat(lang, { numeric: "auto" }).format(
    Math.trunc(seconds / size),
    unit,
  );
}
