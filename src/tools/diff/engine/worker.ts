import type { Rules } from "./match.ts";
import { createComparer, type Result } from "./process.ts";

export interface Request {
  id: number;
  source: string;
  target: string;
  rules: Rules;
}
export interface Response {
  id: number;
  source: string;
  target: string;
  result: Result;
}

const compare = createComparer();

self.onmessage = (event: MessageEvent<Request>) => {
  const { id, source, target, rules } = event.data;
  const result = compare(source, target, rules);
  self.postMessage({ id, source, target, result } satisfies Response);
};
