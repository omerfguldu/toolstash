import { createProcessor, type Options, type Result } from "./process.ts";

export interface Request {
  id: number;
  text: string;
  options: Options;
}
export interface Response {
  id: number;
  text: string;
  result: Result;
}

const run = createProcessor();

self.onmessage = (event: MessageEvent<Request>) => {
  const { id, text, options } = event.data;
  self.postMessage({ id, text, result: run(text, options) } satisfies Response);
};
