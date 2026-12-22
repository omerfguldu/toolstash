import { CircleAlertIcon, CheckIcon, ClockIcon, FileXIcon, XIcon } from "lucide-react";

import { StatusBadge } from "@/components/StatusBar";
import { Button } from "@/components/ui/button";
import { formatBytes, type Lang } from "@/lib/i18n";

import { FORMATS, targetOf, type Format, type Item } from "../engine/queue";
import type { ImageStrings } from "../strings";
import { ChoiceSelect } from "./ChoiceSelect";

interface Props {
  item: Item;
  format: Format;
  lang: Lang;
  t: ImageStrings;
  onTarget: (target: Format) => void;
  onDownload: () => void;
  onCancel: () => void;
  onRemove: () => void;
  onPickAgain: () => void;
}

const PROBLEMS = {
  read: ["eRead", "eReadDo"],
  type: ["eType", "eTypeDo"],
  make: ["eMake", "eMakeDo"],
} as const;

export function FileRow({ item, format, lang, t, ...actions }: Props) {
  const { file, status, problem, result } = item;
  const failed = status === "failed";
  const busy = status === "busy";
  const change = result ? (result.size - file.size) / file.size : null;
  const label = (word: string) => `${word}, ${file.name}`;
  const dimensions = item.width ? `${item.width} × ${item.height}` : t.unknownSize;
  const sizes = [
    [t.colOld, formatBytes(lang, file.size), ""],
    [t.colNew, result ? formatBytes(lang, result.size) : "–", ""],
    [
      t.colDiff,
      change === null
        ? "–"
        : new Intl.NumberFormat(lang, {
            style: "percent",
            maximumFractionDigits: 0,
            signDisplay: "exceptZero",
          }).format(change),
      change !== null && change > 0.005 ? "text-warning" : "",
    ],
  ];

  return (
    <li className="img-entry border-b last:border-b-0">
      <div className="img-row">
        <span className="img-thumb flex size-12 items-center justify-center overflow-hidden rounded-md border bg-surface-sunken text-ink-faint">
          {item.url ? (
            <img src={item.url} alt="" className="size-full object-cover" />
          ) : (
            <FileXIcon className="size-5" />
          )}
        </span>
        <span className="img-who flex min-w-0 flex-col">
          <span className="truncate font-medium" title={file.name}>
            {file.name}
          </span>
          <span className="type-caption text-ink-muted">
            {file.type === "image/gif" ? `${dimensions}, ${t.firstFrame}` : dimensions}
          </span>
        </span>
        <span className="img-sizes">
          {sizes.map(([name, value, colour]) => (
            <span key={name} className="img-size tabular-nums">
              <span className="img-cap type-caption text-ink-muted">{name}</span>
              <span className={`type-small ${colour}`}>{value}</span>
            </span>
          ))}
        </span>
        <span className="img-pick">
          <ChoiceSelect
            label={label(t.colFormat)}
            options={FORMATS}
            value={targetOf(item, format)}
            onChange={actions.onTarget}
            disabled={busy || (failed && problem !== "make")}
          />
        </span>
        <span className="img-stat flex min-w-0 flex-col items-start gap-1 type-small">
          {(status === "queued" || status === "cancelled") && (
            <span className="flex items-center gap-1 whitespace-nowrap text-ink-secondary">
              <ClockIcon className="size-4" />
              {t[status]}
            </span>
          )}
          {busy && (
            <>
              <span className="whitespace-nowrap text-ink-secondary">{t.converting}</span>
              <progress
                className="img-progress"
                max={100}
                value={item.stage}
                aria-label={label(t.progress)}
              />
            </>
          )}
          {status === "done" && (
            <StatusBadge tone="success" icon={CheckIcon}>
              {t.done}
            </StatusBadge>
          )}
          {failed && (
            <StatusBadge tone="error" icon={CircleAlertIcon}>
              {problem === "make" ? t.failedMake : t.failed}
            </StatusBadge>
          )}
        </span>
        <span className="img-ops flex items-center justify-end gap-1">
          {status === "done" && (
            <Button variant="outline" onClick={actions.onDownload} aria-label={label(t.download)}>
              {t.download}
            </Button>
          )}
          {busy && (
            <Button variant="ghost" onClick={actions.onCancel} aria-label={label(t.cancel)}>
              {t.cancel}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            className="img-remove"
            onClick={actions.onRemove}
            aria-label={label(t.remove)}
            title={t.remove}
          >
            <XIcon />
          </Button>
        </span>
      </div>
      {failed && problem && (
        <div
          role="alert"
          className="img-why flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-error-soft p-3"
        >
          <span className="flex flex-1 basis-60 flex-col">
            <span className="font-medium">{t[PROBLEMS[problem][0]]}</span>
            <span className="type-small text-ink-secondary">{t[PROBLEMS[problem][1]]}</span>
          </span>
          <Button variant="outline" onClick={actions.onPickAgain}>
            {t.pickAgain}
          </Button>
        </div>
      )}
    </li>
  );
}
