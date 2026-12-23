import type { Rules } from "./match.ts";
import type { Merged } from "./merge.ts";
import { createComparer, type Result } from "./process.ts";

export type Request =
  | { kind: "compare"; id: number; source: string; target: string; rules: Rules }
  | { kind: "merge"; id: number; stamp: number; take: number[] };
export type Response =
  | { kind: "compare"; id: number; source: string; target: string; result: Result }
  | { kind: "merge"; id: number; stamp: number; merged: Merged };

const compare = createComparer();

self.onmessage = ({ data }: MessageEvent<Request>) => {
  if (data.kind === "merge") {
    const { id, stamp, take } = data;
    const merged = compare.merge(stamp, take);
    if (merged) self.postMessage({ kind: "merge", id, stamp, merged } satisfies Response);
    return;
  }
  const { id, source, target, rules } = data;
  const result = compare(source, target, rules);
  self.postMessage({ kind: "compare", id, source, target, result } satisfies Response);
};
