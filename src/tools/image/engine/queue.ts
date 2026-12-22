/** The file list as data: what is accepted, what gets converted again and what it adds up to */

export type Format = "png" | "jpeg" | "webp";
export type Status = "queued" | "busy" | "done" | "cancelled" | "failed";
/** read: not a readable image. type: not one of the formats. make: the browser could not write it */
export type Problem = "read" | "type" | "make";

export interface Item {
  id: number;
  file: File;
  /** Object URL of the source, "" when there is nothing to show */
  url: string;
  width: number;
  height: number;
  /** Set when this file has a format of its own */
  target: Format | null;
  status: Status;
  problem: Problem | null;
  /** How far the running conversion is, 0 to 100 */
  stage: number;
  result: Blob | null;
  /** The format the result was made in */
  made: Format | null;
}

export const MIME: Record<Format, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};
const EXTENSION: Record<Format, string> = { png: "png", jpeg: "jpg", webp: "webp" };
export const FORMATS = [
  { value: "png", label: "PNG" },
  { value: "jpeg", label: "JPEG" },
  { value: "webp", label: "WebP" },
] as const;

export const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml";

export const isImage = (type: string, name: string) =>
  type ? ACCEPT.split(",").includes(type) : /\.(png|jpe?g|webp|gif|svg)$/i.test(name);

export const targetOf = (item: Item, format: Format) => item.target ?? format;

export const outputName = (name: string, format: Format) =>
  `${name.replace(/\.[^.]+$/, "") || name}.${EXTENSION[format]}`;

/** Never enlarges */
export function fitWidth(width: number, height: number, max: number) {
  const scale = max && width > max ? max / width : 1;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Files that still need converting when the button is pressed */
export const isPending = (item: Item) =>
  item.status === "queued" ||
  item.status === "cancelled" ||
  (item.status === "failed" && item.problem === "make");

/** Back to the start of the queue, unless the file itself is the problem */
export function requeue(item: Item): Item {
  if (item.status === "failed" && item.problem !== "make") return item;
  return { ...item, status: "queued", problem: null, stage: 0, result: null, made: null };
}

export function summarize(items: Item[]) {
  const done = items.filter((item) => item.status === "done" && item.result);
  const failed = items.filter((item) => item.status === "failed").length;
  const before = done.reduce((sum, item) => sum + item.file.size, 0);
  const after = done.reduce((sum, item) => sum + item.result!.size, 0);
  const progress = items.reduce(
    (sum, item) =>
      sum + (item.status === "done" || item.status === "failed" ? 100 : item.stage || 0),
    0,
  );
  return {
    count: items.length,
    done: done.length,
    failed,
    working: items.some((item) => item.status === "busy"),
    before,
    after,
    progress: items.length ? Math.round(progress / items.length) : 0,
    canConvert: items.some(isPending),
  };
}
