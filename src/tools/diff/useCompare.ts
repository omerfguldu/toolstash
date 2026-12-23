/** Sends both inputs and the rules to the worker and keeps the newest answer. */
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

import type { Rules } from "./engine/match";
import type { Merged } from "./engine/merge";
import type { Diff, Result } from "./engine/process";
import type { Request, Response } from "./engine/worker";

/** Above this size typing waits a little longer */
export const LARGE_INPUT = 100 * 1024;

export interface Answer {
  source: string;
  target: string;
  result: Result;
}

export function useCompare(
  source: string,
  target: string,
  rules: Rules,
  immediateRef: RefObject<boolean>,
  onResult: (result: Result) => void,
) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  // The last comparison stays on screen, dimmed, while one side is broken
  const [lastDiff, setLastDiff] = useState<Diff | null>(null);
  const [merged, setMerged] = useState<{ stamp: number; doc: Merged } | null>(null);
  const worker = useRef<Worker>(null);
  const latest = useRef(0);
  const asked = useRef(0);
  const heard = useRef(onResult);
  useEffect(() => {
    heard.current = onResult;
  });

  useEffect(() => {
    const instance = new Worker(new URL("./engine/worker.ts", import.meta.url), {
      type: "module",
    });
    instance.onmessage = ({ data }: MessageEvent<Response>) => {
      if (data.kind === "merge") {
        if (data.id === asked.current) setMerged({ stamp: data.stamp, doc: data.merged });
        return;
      }
      if (data.id !== latest.current) return;
      setAnswer({ source: data.source, target: data.target, result: data.result });
      const { diff, source, target } = data.result;
      if (diff) setLastDiff(diff);
      else if (source.status === "empty" || target.status === "empty") setLastDiff(null);
      heard.current(data.result);
    };
    worker.current = instance;
    return () => instance.terminate();
  }, []);

  const { ignoreOrder, sortKeys, match, ignored, structureOnly, nullMissing } = rules;
  const { ignoreCase, ignoreSpace, tolerance } = rules;
  useEffect(() => {
    const id = ++latest.current;
    const large = source.length + target.length >= LARGE_INPUT;
    const delay = immediateRef.current ? 0 : large ? 300 : 150;
    immediateRef.current = true;
    const timer = setTimeout(() => {
      const chosen = {
        ignoreOrder,
        sortKeys,
        match,
        ignored,
        structureOnly,
        nullMissing,
        ignoreCase,
        ignoreSpace,
        tolerance,
      };
      const request: Request = { kind: "compare", id, source, target, rules: chosen };
      worker.current?.postMessage(request);
    }, delay);
    return () => clearTimeout(timer);
  }, [
    source,
    target,
    ignoreOrder,
    sortKeys,
    match,
    ignored,
    structureOnly,
    nullMissing,
    ignoreCase,
    ignoreSpace,
    tolerance,
    immediateRef,
  ]);

  const merge = useCallback((stamp: number, take: number[]) => {
    const request: Request = { kind: "merge", id: ++asked.current, stamp, take };
    worker.current?.postMessage(request);
  }, []);

  return { answer, lastDiff, merged, merge };
}
