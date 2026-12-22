import { useRef, useState } from "react";

import { ConvertError, convertImage, readImage } from "./convert";
import { isImage, isPending, requeue, targetOf, type Format, type Item } from "./engine/queue";

export interface Settings {
  format: Format;
  /** 0 to 1 */
  quality: number;
  maxWidth: number;
}

/** The file list and the conversion of one file after another */
export function useImageQueue(settings: Settings) {
  const [items, setItems] = useState<Item[]>([]);
  // The running loop needs the list as it is now, not as it was when the button was pressed
  const list = useRef<Item[]>([]);
  // A newer run makes any older one give up
  const generation = useRef(0);
  const nextId = useRef(0);

  function update(change: (items: Item[]) => Item[]) {
    list.current = change(list.current);
    setItems(list.current);
  }
  const patch = (id: number, change: Partial<Item>) =>
    update((all) => all.map((item) => (item.id === id ? { ...item, ...change } : item)));

  const release = (item: Item) => {
    if (item.url) URL.revokeObjectURL(item.url);
  };

  /** Converts everything that is queued, with the settings it was started with */
  async function run(options: Settings) {
    const mine = ++generation.current;
    for (;;) {
      const next = list.current.find((item) => item.status === "queued");
      if (!next) return;
      const format = targetOf(next, options.format);
      patch(next.id, { status: "busy", stage: 10, problem: null });
      try {
        // One file at a time, so that a phone does not run out of memory
        // oxlint-disable-next-line no-await-in-loop
        const out = await convertImage(next.url, {
          format,
          quality: options.quality,
          maxWidth: options.maxWidth,
          onStage: (stage) => mine === generation.current && patch(next.id, { stage }),
        });
        if (mine !== generation.current) return;
        const { blob, width, height } = out;
        patch(next.id, { status: "done", stage: 100, result: blob, made: format, width, height });
      } catch (error) {
        if (mine !== generation.current) return;
        const problem = error instanceof ConvertError ? error.problem : "make";
        patch(next.id, { status: "failed", problem, stage: 0 });
      }
    }
  }

  const running = () => list.current.some((item) => item.status === "busy");

  /** Stops the run; the file it was on goes back to the queue */
  function stop() {
    generation.current++;
    update((all) =>
      all.map((item) => (item.status === "busy" ? { ...item, status: "queued", stage: 0 } : item)),
    );
  }

  function add(files: File[], replace?: number) {
    const fresh = files.map((file): Item => {
      const ok = isImage(file.type, file.name);
      return {
        id: ++nextId.current,
        file,
        url: ok ? URL.createObjectURL(file) : "",
        width: 0,
        height: 0,
        target: null,
        status: ok ? "queued" : "failed",
        problem: ok ? null : "type",
        stage: 0,
        result: null,
        made: null,
      };
    });
    update((all) => {
      const at = all.findIndex((item) => item.id === replace);
      if (at < 0) return [...all, ...fresh];
      release(all[at]!);
      return all.toSpliced(at, 1, ...fresh);
    });
    for (const item of fresh) {
      if (item.status !== "queued") continue;
      readImage(item.url).then(
        ({ width, height }) => patch(item.id, { width, height }),
        () => {
          release(item);
          patch(item.id, { status: "failed", problem: "read", url: "" });
        },
      );
    }
  }

  /** Takes one file out of the run and carries on with the rest */
  function cancel(id: number) {
    patch(id, { status: "cancelled", stage: 0 });
    void run(settings);
  }

  function remove(id: number) {
    const item = list.current.find((x) => x.id === id);
    if (!item) return;
    release(item);
    update((all) => all.filter((x) => x.id !== id));
    if (item.status === "busy") void run(settings);
  }

  return {
    items,
    add,
    cancel,
    remove,
    convert() {
      if (running()) return;
      update((all) => all.map((item) => (isPending(item) ? requeue(item) : item)));
      void run(settings);
    },
    cancelAll() {
      generation.current++;
      update((all) =>
        all.map((item) =>
          item.status === "busy" || item.status === "queued"
            ? { ...item, status: "cancelled", stage: 0 }
            : item,
        ),
      );
    },
    clear() {
      generation.current++;
      list.current.forEach(release);
      update(() => []);
    },
    /** A setting changed: finished files no longer match it */
    reset() {
      stop();
      update((all) => all.map((item) => (item.status === "queued" ? item : requeue(item))));
    },
    setTarget(id: number, target: Format) {
      update((all) => all.map((item) => (item.id === id ? { ...requeue(item), target } : item)));
    },
  };
}
