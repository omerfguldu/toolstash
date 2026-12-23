/** What can be taken out of a comparison: the report, the patch and sorted copies. */
import { ArrowDownAZIcon, CopyIcon, DownloadIcon, FileDiffIcon, GitMergeIcon } from "lucide-react";

import { fill, type Lang } from "@/lib/i18n";

import type { ExportAction } from "./components/ExportItems";
import type { Diff, Side } from "./engine/process";
import { markdownReport } from "./engine/report";
import type { Change } from "./engine/rows";
import { sortedCopy, writePatch } from "./engine/sorted";
import type { DiffStrings } from "./strings";
import { summarise } from "./summary";

interface Context {
  diff: Diff | null;
  /** The result on screen is older than the inputs */
  stale: boolean;
  texts: readonly [string, string];
  sides: (Side | null)[];
  match: string;
  mask: boolean;
  t: DiffStrings;
  lang: Lang;
  copy: (text: string) => void;
  /** The merged document, while the merge view has one */
  merged: (() => string) | null;
}

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function report(diff: Diff, { mask, t, lang }: Context) {
  const names = { add: t.added, rem: t.removed, chg: t.changed, mov: t.moved };
  return markdownReport(
    diff.changes,
    {
      title: t.reportTitle,
      path: t.colPath,
      change: t.reportChange,
      source: t.source,
      target: t.target,
      summary: summarise(diff.counts, t, lang).map((item) => item.text),
      noDifferences: t.noDifferences,
      ignored: diff.ignoredNames.length
        ? fill(t.notListed, { names: diff.ignoredNames.join(", ") })
        : null,
      kind: (change: Change) => (change.typeChanged ? t.typeChangedKind : names[change.kind]),
    },
    mask,
  );
}

export function exportActions(context: Context): ExportAction[] {
  const { diff, stale, texts, sides, match, copy, merged } = context;
  const noResult = !diff || stale;

  const sorted = (i: 0 | 1): ExportAction => ({
    id: i ? "sorted-target" : "sorted-source",
    label: i ? "sortedTarget" : "sortedSource",
    icon: ArrowDownAZIcon,
    group: 2,
    disabled: sides[i]?.status !== "ok",
    run: () => {
      const text = sortedCopy(texts[i], match);
      if (text !== null) copy(text);
    },
  });

  const merging: ExportAction[] = merged
    ? [
        {
          id: "copy-merged",
          label: "copyMerged",
          icon: GitMergeIcon,
          group: 3,
          disabled: noResult,
          run: () => copy(merged()),
        },
        {
          id: "download-merged",
          label: "downloadMerged",
          icon: DownloadIcon,
          group: 3,
          disabled: noResult,
          run: () => download("toolstash.merged.json", merged()),
        },
      ]
    : [];

  return [
    ...merging,
    {
      id: "report",
      label: "report",
      icon: FileDiffIcon,
      group: 0,
      disabled: noResult,
      run: () => copy(report(diff!, context)),
    },
    {
      id: "patch",
      label: "copyPatch",
      icon: CopyIcon,
      group: 1,
      disabled: noResult,
      run: () => copy(writePatch(diff!.patch)),
    },
    {
      id: "download",
      label: "downloadPatch",
      icon: DownloadIcon,
      group: 1,
      disabled: noResult,
      run: () => download("toolstash.patch.json", writePatch(diff!.patch)),
    },
    sorted(0),
    sorted(1),
  ];
}
