/** The differences as a Markdown table, to paste into an issue or a message. */
import type { Change, Preview } from "./rows.ts";

export interface ReportWords {
  title: string;
  path: string;
  change: string;
  source: string;
  target: string;
  /** Already filled in, such as "2 added" */
  summary: string[];
  noDifferences: string;
  /** Names the fields that differ but are left out, or null when there are none */
  ignored: string | null;
  kind: (change: Change) => string;
}

/** A table cell holding a value; neither pipes nor backticks may break out of it */
function code(text: string) {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  const pad = longest ? " " : "";
  return `${fence}${pad}${text.replaceAll("|", "\\|")}${pad}${fence}`;
}

export function markdownReport(changes: Change[], words: ReportWords, mask: boolean): string {
  const value = (preview: Preview | null) =>
    preview ? code(mask ? preview.masked : preview.text) : "–";
  const lines = [`## ${words.title}`, ""];
  if (changes.length) {
    lines.push(
      words.summary.join(", "),
      "",
      `| ${words.path} | ${words.change} | ${words.source} | ${words.target} |`,
      "| --- | --- | --- | --- |",
      ...changes.map(
        (change) =>
          `| ${code(mask ? change.plain : change.where)} | ${words.kind(change)} | ${value(change.a)} | ${value(change.b)} |`,
      ),
    );
  } else lines.push(words.noDifferences);
  if (words.ignored) lines.push("", words.ignored);
  return `${lines.join("\n")}\n`;
}
