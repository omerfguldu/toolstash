import { DownloadIcon, EraserIcon, FolderOpenIcon, PlayIcon, RepeatIcon } from "lucide-react";
import { useRef, useState } from "react";

import { useToolCommands, type Command } from "@/app/commands";
import { usePreferences } from "@/app/preferences";
import { Segmented, Toolbar } from "@/components/Toolbar";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useIncoming } from "@/hooks/useIncoming";
import { fill, formatBytes, formatNumber } from "@/lib/i18n";
import { load, save } from "@/lib/storage";
import type { ToolProps } from "@/tools/types";

import { ChoiceSelect } from "./components/ChoiceSelect";
import { FileRow } from "./components/FileRow";
import {
  ACCEPT,
  FORMATS,
  outputName,
  summarize,
  targetOf,
  type Format,
  type Item,
} from "./engine/queue";
import { imageStrings, type ImageStrings } from "./strings";
import { useImageQueue } from "./useImageQueue";

import "./image.css";

const QUALITIES = ["95", "80", "70", "60"];
const WIDTHS = ["0", "2560", "1920", "1280", "640"];

function download(item: Item) {
  if (!item.result || !item.made) return;
  const url = URL.createObjectURL(item.result);
  const link = document.createElement("a");
  link.href = url;
  link.download = outputName(item.file.name, item.made);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function ImageTool({ active }: ToolProps) {
  const { lang } = usePreferences();
  const t = imageStrings[lang];
  const picker = useRef<HTMLInputElement>(null);
  // The row the next picked file replaces
  const replacing = useRef<number>(undefined);
  const [over, setOver] = useState(false);
  const [format, setFormat] = useState<Format>(() =>
    load("image.format", "webp", (v) => FORMATS.some((f) => f.value === v)),
  );
  const [quality, setQuality] = useState(() =>
    load("image.quality", "80", (v) => QUALITIES.includes(v as string)),
  );
  const [maxWidth, setMaxWidth] = useState(() =>
    load("image.maxWidth", "0", (v) => WIDTHS.includes(v as string)),
  );

  const queue = useImageQueue({
    format,
    quality: Number(quality) / 100,
    maxWidth: Number(maxWidth),
  });
  const { items } = queue;
  const summary = summarize(items);
  const lossy = format !== "png" || items.some((item) => targetOf(item, format) !== "png");

  function choose<T extends string>(key: string, current: T, set: (v: T) => void) {
    return (next: T) => {
      if (next === current) return;
      set(next);
      save(key, next);
      queue.reset();
    };
  }
  const chooseFormat = choose("image.format", format, setFormat);

  function pick(replace?: number) {
    replacing.current = replace;
    picker.current?.click();
  }

  function downloadAll() {
    const done = items.filter((item) => item.status === "done");
    if (!done.length) return void toast.add({ title: t.nothing, type: "warning" });
    // One after another: browsers drop downloads that start in the same instant
    done.forEach((item, i) => setTimeout(() => download(item), i * 200));
  }

  useIncoming(active, { onFiles: (files) => queue.add(files), onDrag: setOver });

  useToolCommands("image", () => {
    const command = (
      group: Command["group"],
      id: string,
      key: keyof ImageStrings,
      icon: Command["icon"],
      run: () => void,
      checked?: boolean,
    ): Command => ({
      group,
      id,
      label: t[key],
      keywords: [imageStrings.en[key], imageStrings.tr[key]],
      icon,
      run,
      checked,
    });
    const to = (value: Format, key: keyof ImageStrings) =>
      command(
        "transform",
        `to-${value}`,
        key,
        RepeatIcon,
        () => chooseFormat(value),
        format === value,
      );
    return [
      command("transform", "convert", "convert", PlayIcon, queue.convert),
      to("png", "toPng"),
      to("jpeg", "toJpeg"),
      to("webp", "toWebp"),
      command("actions", "open", "openFile", FolderOpenIcon, () => pick()),
      command("actions", "download", "downloadAll", DownloadIcon, downloadAll),
      command("actions", "clear", "clear", EraserIcon, queue.clear),
    ];
  });

  const count = (one: string, many: string, n: number) =>
    n === 1 ? one : fill(many, { n: formatNumber(lang, n) });
  const saved = summary.before - summary.after;
  const state = [
    (summary.working || summary.failed > 0) && summary.done > 0
      ? fill(t.nDone, { n: formatNumber(lang, summary.done) })
      : "",
    summary.failed ? count(t.nFailed1, t.nFailed, summary.failed) : "",
    summary.count && summary.done === summary.count ? t.allDone : "",
  ]
    .filter(Boolean)
    .join(", ");
  const saving =
    summary.done > 0 && summary.before > 0
      ? fill(saved >= 0 ? t.saving : t.growth, {
          v: `${formatBytes(lang, Math.abs(saved))} (${new Intl.NumberFormat(lang, {
            style: "percent",
            maximumFractionDigits: 0,
          }).format(Math.abs(saved) / summary.before)})`,
        })
      : "";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Toolbar dense>
        <Segmented label={t.target} value={format} onChange={chooseFormat} options={FORMATS} />
        <div className="flex flex-wrap items-center gap-2 max-md:order-last max-md:w-full">
          {lossy && (
            <span className="flex items-center gap-2 type-small whitespace-nowrap text-ink-secondary">
              {t.quality}
              <span className="w-20">
                <ChoiceSelect
                  label={t.quality}
                  value={quality}
                  options={QUALITIES.map((value) => ({ value, label: value }))}
                  onChange={choose("image.quality", quality, setQuality)}
                />
              </span>
            </span>
          )}
          <span className="flex items-center gap-2 type-small whitespace-nowrap text-ink-secondary">
            {t.maxWidth}
            <span className="w-28">
              <ChoiceSelect
                label={t.maxWidth}
                value={maxWidth}
                options={WIDTHS.map((value) => ({
                  value,
                  label: value === "0" ? t.original : value,
                }))}
                onChange={choose("image.maxWidth", maxWidth, setMaxWidth)}
              />
            </span>
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" onClick={queue.clear} disabled={!items.length}>
            {t.clear}
          </Button>
          <Button onClick={queue.convert} disabled={!summary.canConvert || summary.working}>
            {t.convert}
          </Button>
        </div>
      </Toolbar>

      <div className="flex min-h-0 flex-1 flex-col">
        {!items.length ? (
          <section
            aria-label={t.dropHere}
            className={`m-2 flex min-h-0 flex-1 flex-col items-center justify-center gap-2 rounded-lg border px-6 py-12 text-center transition-colors duration-[120ms] ${over ? "border-accent-text bg-accent-soft text-ink-secondary" : "border-transparent text-ink-muted"}`}
          >
            <h2 className="type-display text-balance text-ink">{over ? t.dropNow : t.dropHere}</h2>
            <p className="flex flex-wrap justify-center gap-x-1 type-small">
              <span>{t.accepts}</span>
              <span>{t.local}</span>
            </p>
            <Button
              variant="link"
              className="mt-2 text-accent-text underline underline-offset-3"
              onClick={() => pick()}
            >
              {t.pick}
            </Button>
          </section>
        ) : (
          <section
            aria-label={t.files}
            className={`img-list flex min-h-0 flex-1 flex-col overflow-hidden transition-colors duration-[120ms] ${over ? "bg-accent-soft ring-1 ring-accent-text ring-inset" : ""}`}
          >
            <div
              aria-hidden="true"
              className="img-cols h-9 shrink-0 border-b type-small whitespace-nowrap text-ink-muted"
            >
              <span>{t.colFile}</span>
              <span className="justify-self-end">{t.colOld}</span>
              <span className="justify-self-end">{t.colNew}</span>
              <span className="justify-self-end">{t.colDiff}</span>
              <span>{t.colFormat}</span>
              <span>{t.colStatus}</span>
              <span />
            </div>
            <ul className="min-h-0 flex-1 scroll-thin overflow-x-hidden overflow-y-auto">
              {items.map((item) => (
                <FileRow
                  key={item.id}
                  item={item}
                  format={format}
                  lang={lang}
                  t={t}
                  onTarget={(target) => queue.setTarget(item.id, target)}
                  onDownload={() => download(item)}
                  onCancel={() => queue.cancel(item.id)}
                  onRemove={() => queue.remove(item.id)}
                  onPickAgain={() => pick(item.id)}
                />
              ))}
            </ul>
            <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-t px-3 py-2">
              <output className="flex flex-wrap gap-x-4 gap-y-1 type-small">
                <span>{count(t.count1, t.countN, summary.count)}</span>
                {state && <span className="text-ink-muted">{state}</span>}
                {saving && <span className="text-ink-secondary">{saving}</span>}
              </output>
              {summary.working && (
                <progress
                  className="img-progress w-30!"
                  max={100}
                  value={summary.progress}
                  aria-label={t.progress}
                />
              )}
              <div className="ml-auto flex gap-2">
                <Button variant="ghost" onClick={() => pick()}>
                  {t.addFile}
                </Button>
                {summary.working ? (
                  <Button variant="outline" onClick={queue.cancelAll}>
                    {t.cancelAll}
                  </Button>
                ) : (
                  <Button variant="outline" onClick={downloadAll} disabled={!summary.done}>
                    {t.downloadAll}
                  </Button>
                )}
              </div>
            </div>
          </section>
        )}
      </div>

      <input
        ref={picker}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          if (files.length) queue.add(files, replacing.current);
          replacing.current = undefined;
          event.target.value = "";
        }}
      />
    </div>
  );
}
