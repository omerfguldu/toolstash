import { useState } from "react";

/**
 * The newest successful result, kept while the input is broken and dropped when it is empty.
 * The result must keep its identity between renders (useMemo).
 */
export function useLastGood<R extends { ok: boolean }>(result: R | null) {
  type Good = Extract<R, { ok: true }>;
  const [kept, setKept] = useState<Good | null>(null);
  const next = result === null ? null : result.ok ? (result as Good) : kept;
  if (next !== kept) setKept(next);
  return next;
}
