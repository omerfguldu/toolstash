/** Sends the input and options to the worker and keeps the newest answer. */
import { useEffect, useRef, useState, type RefObject } from "react";

import type { Options, Result } from "./engine/process";
import type { Request, Response } from "./engine/worker";

/** Above this size nothing wraps and typing waits a little longer */
export const LARGE_INPUT = 100 * 1024;

type Ok = Extract<Result, { status: "ok" }>;

export function useProcessor(text: string, options: Options, immediateRef: RefObject<boolean>) {
  const [answer, setAnswer] = useState<{ text: string; result: Result } | null>(null);
  // The last good result stays on screen, dimmed, while the input is broken
  const [lastOk, setLastOk] = useState<Ok | null>(null);
  const worker = useRef<Worker>(null);
  const latest = useRef(0);

  useEffect(() => {
    const instance = new Worker(new URL("./engine/worker.ts", import.meta.url), {
      type: "module",
    });
    instance.onmessage = ({ data }: MessageEvent<Response>) => {
      if (data.id !== latest.current) return;
      setAnswer({ text: data.text, result: data.result });
      if (data.result.status === "ok") setLastOk(data.result);
      else if (data.result.status === "empty") setLastOk(null);
    };
    worker.current = instance;
    return () => instance.terminate();
  }, []);

  const { view, mode, indent, sorted, path } = options;
  useEffect(() => {
    const id = ++latest.current;
    const delay = immediateRef.current ? 0 : text.length >= LARGE_INPUT ? 300 : 150;
    immediateRef.current = true;
    const timer = setTimeout(() => {
      const request: Request = { id, text, options: { view, mode, indent, sorted, path } };
      worker.current?.postMessage(request);
    }, delay);
    return () => clearTimeout(timer);
  }, [text, view, mode, indent, sorted, path, immediateRef]);

  return { answer, lastOk };
}
