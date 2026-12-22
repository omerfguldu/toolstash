import { undo } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
import {
  AlignLeftIcon,
  ArrowDownAZIcon,
  ChevronDownIcon,
  CodeXmlIcon,
  CopyIcon,
  DownloadIcon,
  EraserIcon,
  FileTextIcon,
  FolderOpenIcon,
  IndentIncreaseIcon,
  ListTreeIcon,
  Minimize2Icon,
  SearchCodeIcon,
  TableIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";

import { useToolCommands, type Command } from "@/app/commands";
import { usePreferences } from "@/app/preferences";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { toast } from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { fill, formatNumber } from "@/lib/i18n";
import { load, save } from "@/lib/storage";
import type { ToolProps } from "@/tools/types";

import { ErrorCard } from "./components/ErrorCard";
import { Pane } from "./components/Pane";
import { QueryBar } from "./components/QueryBar";
import { StatusBar } from "./components/StatusBar";
import { TableView } from "./components/TableView";
import { Toolbar } from "./components/Toolbar";
import { TreeView } from "./components/TreeView";
import { InputEditor } from "./editor/InputEditor";
import { OutputEditor } from "./editor/OutputEditor";
import { parsePath } from "./engine/jsonpath";
import type { Indent, Mode, View } from "./engine/process";
import { jsonStrings, type JsonStrings } from "./strings";
import { LARGE_INPUT, useProcessor } from "./useProcessor";

const SAMPLE =
  '{"name":"Ada Lovelace","age":36,"languages":["en","tr"],"address":{"city":"London","country":"UK"},"active":true,"score":9.5,"notes":null}';

const VIEWS: View[] = ["text", "tree", "table", "ts"];
const VIEW_ICONS = { text: AlignLeftIcon, tree: ListTreeIcon, table: TableIcon, ts: CodeXmlIcon };
/** How long typing has to pause before the error card appears, on top of the parse delay */
const CARD_DELAY = 450;

type Layout = Record<string, number>;

export default function JsonTool({ active }: ToolProps) {
  const { lang } = usePreferences();
  const t: JsonStrings = jsonStrings[lang];
  const isMobile = useIsMobile();

  const editor = useRef<EditorView>(null);
  const filePicker = useRef<HTMLInputElement>(null);
  const queryInput = useRef<HTMLInputElement>(null);
  // Whether the next run skips the typing delay, and whether the last edit was typed
  const immediate = useRef(true);
  const typed = useRef(false);

  const [text, setText] = useState("");
  const [mode, setMode] = useState<Mode>("format");
  const [indent, setIndent] = useState<Indent>(() =>
    load("json.indent", "2", (v) => v === "2" || v === "4" || v === "tab"),
  );
  const [view, setView] = useState<View>("text");
  const [sorted, setSorted] = useState(false);
  const [query, setQuery] = useState<{ input: string; path: string } | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [splitLayout] = useState<Layout | undefined>(() =>
    load("json.split", undefined, (v) => typeof v === "object" && v !== null),
  );

  const { answer, lastOk } = useProcessor(
    text,
    { view, mode, indent, sorted, path: query?.path ?? "" },
    immediate,
  );

  const failure = answer?.result.status === "error" ? answer.result : null;
  const current = answer?.result.status === "empty" ? null : lastOk;
  const output = current?.output ?? null;
  const large = text.length >= LARGE_INPUT;
  const canCopy = !failure && !!output && !output.noMatch;
  const invalidPath = !!query?.input.trim() && !parsePath(query.input);
  const matches = query?.path ? (current?.matches ?? 0) : 0;

  // A valid input closes the card at once; a broken one opens it after a pause in typing
  if (cardOpen && answer && !failure) setCardOpen(false);
  useEffect(() => {
    if (!answer || answer.text !== text || answer.result.status !== "error") return;
    const timer = setTimeout(() => setCardOpen(true), typed.current ? CARD_DELAY : 0);
    return () => clearTimeout(timer);
  }, [answer, text]);

  const focusInput = () => editor.current?.focus();

  /** Replaces the whole input as one edit, so undo brings the old text back */
  function replaceInput(next: string, userEvent: string) {
    const view = editor.current;
    if (!view) return;
    const head = userEvent === "input.repair" ? view.state.selection.main.head : 0;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: next },
      selection: { anchor: Math.min(head, next.replace(/\r\n?/g, "\n").length) },
      userEvent,
      scrollIntoView: true,
    });
  }

  function loadFile(file: File) {
    void file.text().then((content) => replaceInput(content.replace(/^\uFEFF/, ""), "input.load"));
  }

  const notice = (title: string, type: "success" | "warning" = "warning") =>
    toast.add({ title, type });

  /** Says why there is nothing to act on, when there is nothing */
  function hasOutput() {
    if (failure) notice(t.fixFirst);
    else if (!output) notice(t.noOutput);
    else if (output.noMatch) notice(t.noMatches);
    else return true;
    return false;
  }

  async function copy() {
    if (!hasOutput() || !output) return;
    try {
      await navigator.clipboard.writeText(output.text);
      notice(t.copied, "success");
    } catch {
      notice(t.copyBlocked);
    }
  }

  function download() {
    if (!hasOutput() || !output) return;
    const ts = output.language === "ts";
    const url = URL.createObjectURL(
      new Blob([output.text], { type: ts ? "text/plain" : "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = ts
      ? "toolstash.ts"
      : mode === "minify"
        ? "toolstash.min.json"
        : "toolstash.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  function repair() {
    const fixed = failure?.repair;
    if (!fixed || answer?.text !== text) return;
    replaceInput(fixed, "input.repair");
    const repaired = editor.current?.state.doc.toString();
    focusInput();
    const id = toast.add({
      title: t.repaired,
      type: "success",
      actionProps: {
        children: t.undo,
        onClick: () => {
          const view = editor.current;
          if (view && view.state.doc.toString() === repaired) undo(view);
          toast.close(id);
          focusInput();
        },
      },
    });
  }

  const chooseMode = (next: Mode) => {
    setMode(next);
    setView("text");
  };

  const chooseIndent = (next: Indent) => {
    setIndent(next);
    save("json.indent", next);
  };

  function openQuery() {
    if (failure) return void notice(t.fixFirst);
    if (!current) return void notice(t.noOutput);
    if (query) queryInput.current?.select();
    else setQuery({ input: "", path: "" });
  }

  function closeQuery() {
    setQuery(null);
    focusInput();
  }

  function changeQuery(input: string) {
    setQuery((was) => {
      if (!was) return was;
      const invalid = !!input.trim() && !parsePath(input);
      return { input, path: invalid ? was.path : input.trim() };
    });
  }

  function onKeyDown(event: ReactKeyboardEvent) {
    if (event.key !== "Escape" || !query || event.defaultPrevented) return;
    event.preventDefault();
    closeQuery();
  }

  useEffect(() => {
    if (active) editor.current?.focus();
  }, [active]);

  // A paste outside any field goes into the input
  const pasteTarget = useRef({ loadFile, focusInput });
  useEffect(() => {
    pasteTarget.current = { loadFile, focusInput };
  });
  useEffect(() => {
    if (!active) return;
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as Element;
      const field = target.closest?.('input, textarea, select, [contenteditable="true"]');
      // The output editor is read-only, so a paste there belongs to the input too
      if (field && !field.closest('[data-pane="output"] .cm-editor')) return;
      const file = event.clipboardData?.files[0];
      const pasted = event.clipboardData?.getData("text");
      const view = editor.current;
      if (!view || (!file && !pasted)) return;
      event.preventDefault();
      pasteTarget.current.focusInput();
      if (file) pasteTarget.current.loadFile(file);
      else view.dispatch(view.state.replaceSelection(pasted!), { userEvent: "input.paste" });
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [active]);

  useToolCommands("json", () => {
    const both = (key: keyof JsonStrings) => [jsonStrings.en[key], jsonStrings.tr[key]];
    const command = (
      group: Command["group"],
      id: string,
      key: keyof JsonStrings,
      icon: Command["icon"],
      run: () => void,
      checked?: boolean,
    ): Command => ({ group, id, label: t[key], keywords: both(key), icon, run, checked });

    return [
      ...VIEWS.map((id) =>
        command("view", `view-${id}`, id, VIEW_ICONS[id], () => setView(id), view === id),
      ),
      command(
        "transform",
        "format",
        "format",
        IndentIncreaseIcon,
        () => chooseMode("format"),
        mode === "format",
      ),
      command(
        "transform",
        "minify",
        "minify",
        Minimize2Icon,
        () => chooseMode("minify"),
        mode === "minify",
      ),
      command("transform", "sort", "sortKeys", ArrowDownAZIcon, () => setSorted((v) => !v), sorted),
      command("transform", "types", "makeTypes", CodeXmlIcon, () => setView("ts")),
      command("transform", "query", "queryPath", SearchCodeIcon, openQuery),
      command("actions", "copy", "copy", CopyIcon, () => void copy()),
      command("actions", "clear", "clear", EraserIcon, () => {
        replaceInput("", "input.clear");
        focusInput();
      }),
      command("actions", "sample", "sample", FileTextIcon, () =>
        replaceInput(SAMPLE, "input.load"),
      ),
      command("actions", "open", "openFile", FolderOpenIcon, () => filePicker.current?.click()),
      command("actions", "download", "download", DownloadIcon, download),
    ];
  });

  return (
    // Escape closes the query bar from anywhere inside the tool
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div className="flex h-full min-h-0 flex-col" onKeyDown={onKeyDown}>
      <Toolbar
        t={t}
        mode={mode}
        onMode={chooseMode}
        indent={indent}
        onIndent={chooseIndent}
        canCopy={canCopy}
        onCopy={() => void copy()}
        onClear={() => {
          replaceInput("", "input.clear");
          focusInput();
        }}
      />

      <div className="min-h-0 flex-1 px-2 md:px-4">
        <ResizablePanelGroup
          orientation={isMobile ? "vertical" : "horizontal"}
          defaultLayout={splitLayout}
          onLayoutChanged={(layout) => {
            if (!isMobile) save("json.split", layout);
          }}
        >
          <ResizablePanel id="input" defaultSize="50%" minSize={isMobile ? "120px" : "240px"}>
            <Pane
              title={t.input}
              className="focus-within:border-hairline-strong"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                if (event.defaultPrevented) return;
                event.preventDefault();
                const file = event.dataTransfer.files[0];
                if (file) loadFile(file);
              }}
            >
              <div className="relative min-h-0 flex-1">
                <InputEditor
                  viewRef={editor}
                  label={t.input}
                  wrap={!large}
                  error={failure?.error ?? null}
                  onChange={(next, isImmediate) => {
                    immediate.current = isImmediate;
                    typed.current = !isImmediate;
                    setText(next);
                  }}
                  onFile={loadFile}
                />
                {!text && (
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 px-6 text-center">
                    <p className="type-display">{t.paste}</p>
                    <p className="type-small text-ink-muted">{t.hint}</p>
                    <div className="pointer-events-auto mt-2 flex gap-1">
                      <Button variant="link" onClick={() => replaceInput(SAMPLE, "input.load")}>
                        {t.sample}
                      </Button>
                      <Button variant="link" onClick={() => filePicker.current?.click()}>
                        {t.dropFile}
                      </Button>
                    </div>
                  </div>
                )}
                {cardOpen && failure && (
                  <ErrorCard
                    error={failure.error}
                    canRepair={!!failure.repair}
                    onRepair={repair}
                    t={t}
                  />
                )}
              </div>
            </Pane>
          </ResizablePanel>

          <ResizableHandle
            withHandle
            aria-label={t.resize}
            className="w-2 bg-transparent after:hidden aria-[orientation=horizontal]:h-2"
          />

          <ResizablePanel id="output" defaultSize="50%" minSize={isMobile ? "120px" : "240px"}>
            <Pane
              title={t.output}
              data-pane="output"
              actions={
                <>
                  {sorted && <span className="truncate type-caption">{t.sortedNote}</span>}
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="sm"
                          className="ml-auto font-normal text-ink-muted"
                          aria-label={fill(t.viewLabel, { view: t[view] })}
                        />
                      }
                    >
                      {t[view]}
                      <ChevronDownIcon data-icon="inline-end" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="min-w-40">
                      <DropdownMenuGroup>
                        <DropdownMenuRadioGroup
                          value={view}
                          onValueChange={(v) => setView(v as View)}
                        >
                          {VIEWS.map((id) => (
                            <DropdownMenuRadioItem key={id} value={id} closeOnClick className="h-8">
                              {t[id]}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              }
            >
              {query && (
                <QueryBar
                  inputRef={queryInput}
                  value={query.input}
                  invalid={invalidPath}
                  note={
                    invalidPath
                      ? t.badPath
                      : matches === 0
                        ? ""
                        : matches === 1
                          ? t.match1
                          : fill(t.matchN, { n: formatNumber(lang, matches) })
                  }
                  onChange={changeQuery}
                  onClose={closeQuery}
                  t={t}
                />
              )}
              <div className={`min-h-0 flex-1 ${failure ? "opacity-50" : ""}`}>
                {!output ? null : output.noMatch ? (
                  <output className="flex h-full items-center justify-center text-ink-muted">
                    {t.noMatches}
                  </output>
                ) : output.tree ? (
                  <TreeView rows={output.tree} t={t} lang={lang} />
                ) : output.table ? (
                  <TableView table={output.table} t={t} />
                ) : (
                  <OutputEditor
                    value={output.text}
                    language={output.language}
                    wrap={mode === "minify" && output.language === "json" && !large}
                    label={t.output}
                  />
                )}
              </div>
            </Pane>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      <StatusBar
        t={t}
        lang={lang}
        stats={current?.stats ?? null}
        error={failure?.error ?? null}
        large={large}
      />

      <input
        ref={filePicker}
        type="file"
        accept=".json,.txt,application/json,text/plain"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) loadFile(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}
