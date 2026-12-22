import assert from "node:assert/strict";
import { test } from "node:test";

import { fitWidth, isImage, outputName, requeue, summarize, targetOf, type Item } from "./queue.ts";

let id = 0;
const item = (change: Partial<Item> = {}, size = 1000): Item => ({
  id: ++id,
  file: new File([new Uint8Array(size)], "a.png", { type: "image/png" }),
  url: "",
  width: 10,
  height: 10,
  target: null,
  status: "queued",
  problem: null,
  stage: 0,
  result: null,
  made: null,
  ...change,
});

test("accepts the listed formats, by name when the type is missing", () => {
  assert.ok(isImage("image/svg+xml", "a.svg"));
  assert.ok(isImage("", "photo.JPEG"));
  assert.ok(!isImage("image/tiff", "a.tiff"));
  assert.ok(!isImage("", "notes.txt"));
});

test("names the output after the source", () => {
  assert.equal(outputName("my.photo.png", "jpeg"), "my.photo.jpg");
  assert.equal(outputName("noext", "webp"), "noext.webp");
  assert.equal(outputName(".png", "webp"), ".png.webp");
});

test("shrinks to the widest allowed, never enlarges", () => {
  assert.deepEqual(fitWidth(4000, 3000, 1920), { width: 1920, height: 1440 });
  assert.deepEqual(fitWidth(800, 600, 1920), { width: 800, height: 600 });
  assert.deepEqual(fitWidth(800, 600, 0), { width: 800, height: 600 });
  assert.deepEqual(fitWidth(5000, 1, 640), { width: 640, height: 1 });
});

test("prefers the format set on the file", () => {
  assert.equal(targetOf(item(), "webp"), "webp");
  assert.equal(targetOf(item({ target: "png" }), "webp"), "png");
});

test("queues finished files again, but not unreadable ones", () => {
  const done = item({ status: "done", result: new Blob(["x"]), made: "webp", stage: 100 });
  assert.equal(requeue(done).status, "queued");
  assert.equal(requeue(done).result, null);
  assert.equal(requeue(item({ status: "failed", problem: "make" })).status, "queued");
  assert.equal(requeue(item({ status: "failed", problem: "read" })).status, "failed");
});

test("adds the list up", () => {
  const summary = summarize([
    item({ status: "done", result: new Blob([new Uint8Array(250)]) }),
    item({ status: "busy", stage: 40 }),
    item({ status: "failed", problem: "read" }),
    item(),
  ]);
  assert.equal(summary.done, 1);
  assert.equal(summary.failed, 1);
  assert.equal(summary.working, true);
  assert.equal(summary.before, 1000);
  assert.equal(summary.after, 250);
  assert.equal(summary.progress, 60);
  assert.equal(summary.canConvert, true);
  assert.equal(summarize([]).canConvert, false);
});
