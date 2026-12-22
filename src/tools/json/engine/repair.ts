import { jsonrepair } from "jsonrepair";

import { readJson } from "../../../lib/json/tokens.ts";

/** The repaired text, or null when jsonrepair cannot produce valid JSON. */
export function repairJson(text: string): string | null {
  try {
    const fixed = jsonrepair(text);
    return fixed !== text && readJson(fixed).ok ? fixed : null;
  } catch {
    return null;
  }
}
