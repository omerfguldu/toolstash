import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { redo, undo } from "@codemirror/commands";
import { json } from "@codemirror/lang-json";
import { openSearchPanel } from "@codemirror/search";
import { keymap, type EditorView } from "@codemirror/view";
import {
  AlignLeftIcon,
  ArrowDownAZIcon,
  ChevronDownIcon,
  CodeXmlIcon,
  CopyIcon,
  DownloadIcon,
  EraserIcon,
  EyeOffIcon,
  FileTextIcon,
  FolderOpenIcon,
  GitCompareArrowsIcon,
  IndentIncreaseIcon,
  ListTreeIcon,
  Minimize2Icon,
  SearchCodeIcon,
  SearchIcon,
  WandSparklesIcon,
  TableIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";

import { useToolCommands, type Command } from "@/app/commands";
import { sendToCompare } from "@/app/handoff";
import { usePreferences } from "@/app/preferences";
import { InputEditor, replaceDoc } from "@/components/editor/InputEditor";
import { OutputEditor } from "@/components/editor/OutputEditor";
import { EmptyState } from "@/components/EmptyState";
import { JsonErrorCard } from "@/components/JsonErrorCard";
import { Pane } from "@/components/Pane";
import { TwoPane } from "@/components/TwoPane";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { copyText } from "@/hooks/copyText";
import { useIncoming } from "@/hooks/useIncoming";
import { fill, formatNumber } from "@/lib/i18n";
import { hasMod } from "@/lib/platform";
import { load, save } from "@/lib/storage";
import type { ToolProps } from "@/tools/types";

import { QueryBar } from "./components/QueryBar";
import { StatusBar } from "./components/StatusBar";
import { TableView } from "./components/TableView";
import { Toolbar } from "./components/Toolbar";
import { TreeView } from "./components/TreeView";
import { applyEdit, formatDocument, jsonPath, valueAt, type Edit, type Path } from "./engine/edit";
import { parsePath } from "./engine/jsonpath";
import { unitOf, type Indent, type Mode, type View } from "./engine/process";
import { jsonStrings, type JsonStrings } from "./strings";
import { LARGE_INPUT, useProcessor } from "./useProcessor";

const SAMPLE =
  '{"name":"Ada Lovelace","age":36,"languages":["en","tr"],"address":{"city":"London","country":"UK"},"active":true,"score":9.5,"notes":null}';

const VIEWS: View[] = ["text", "tree", "table", "ts"];
const VIEW_ICONS = { text: AlignLeftIcon, tree: ListTreeIcon, table: TableIcon, ts: CodeXmlIcon };
/** How long typing has to pause before the error card appears, on top of the parse delay */
const CARD_DELAY = 450;
const grammar = [json(), closeBrackets(), keymap.of(closeBracketsKeymap)];

export default function JsonTool({ active }: ToolProps) {
  const { lang } = usePreferences();
  const t: JsonStrings = jsonStrings[lang];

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

  function replaceInput(next: string, userEvent: string) {
    const view = editor.current;
    if (!view) return;
    const anchor = userEvent === "input.repair" ? view.state.selection.main.head : 0;
    replaceDoc(view, next, userEvent, anchor);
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
    if (!hasOutput() || !output) return false;
    try {
      await navigator.clipboard.writeText(output.text);
      notice(t.copied, "success");
      return true;
    } catch {
      notice(t.copyBlocked);
      return false;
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
    focusInput();
    offerUndo(t.repaired);
  }

  /** Confirms a change to the input and offers to take it back */
  function offerUndo(title: string) {
    const changed = editor.current?.state.doc.toString();
    const id = toast.add({
      title,
      type: "success",
      actionProps: {
        children: t.undo,
        onClick: () => {
          const view = editor.current;
          if (view && view.state.doc.toString() === changed) undo(view);
          toast.close(id);
          focusInput();
        },
      },
    });
  }

  /** Rewrites the input with one change to the document */
  function editDocument(change: Edit) {
    const view = editor.current;
    if (!view) return null;
    const result = applyEdit(view.state.doc.toString(), change, unitOf(indent));
    if (!result) return null;
    replaceInput(result.text, "input.tree");
    const n = formatNumber(lang, result.count);
    if (change.type === "delete") offerUndo(t.deleted);
    else if (change.type === "deleteKey") offerUndo(fill(t.deletedN, { n }));
    else if (change.type.startsWith("mask")) {
      offerUndo(result.count === 1 ? t.masked1 : fill(t.maskedN, { n }));
    }
    return result;
  }

  function maskSensitive() {
    if (failure) return void notice(t.fixFirst);
    if (!current) return void notice(t.noOutput);
    if (!editDocument({ type: "maskSensitive" })) notice(t.nothingSensitive);
  }

  function formatInput() {
    const view = editor.current;
    if (!view || !text.trim()) return;
    if (failure) return void notice(t.fixFirst);
    const before = view.state.doc.toString();
    const next = formatDocument(before, unitOf(indent), sorted);
    if (next !== null && next !== before) replaceInput(next, "input.format");
  }

  function copyNode(what: "value" | "path", path: Path) {
    const source = editor.current?.state.doc.toString() ?? "";
    const copied = what === "path" ? jsonPath(path) : valueAt(source, path, unitOf(indent));
    if (copied !== null) void copyText(copied, { copied: t.copied, blocked: t.copyBlocked });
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

  useIncoming(active, {
    onFiles: ([file]) => {
      if (file) loadFile(file);
      focusInput();
    },
    onText: (pasted) => {
      const view = editor.current;
      if (!view) return;
      focusInput();
      view.dispatch(view.state.replaceSelection(pasted), { userEvent: "input.paste" });
    },
  });

  // Keys that work from anywhere in the tool, such as from the tree after an edit
  const shortcuts = useRef({ formatInput, focusInput });
  useEffect(() => {
    shortcuts.current = { formatInput, focusInput };
  });
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.shiftKey && event.altKey && event.code === "KeyF") {
        event.preventDefault();
        shortcuts.current.formatInput();
        return;
      }
      const target = event.target as Element;
      if (!hasMod(event) || event.key.toLowerCase() !== "z") return;
      // Fields and editors undo their own text
      if (target.closest?.("input, textarea, .cm-editor, [role=dialog]")) return;
      const view = editor.current;
      if (!view) return;
      event.preventDefault();
      (event.shiftKey ? redo : undo)(view);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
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
      command("transform", "format-input", "formatInput", WandSparklesIcon, formatInput),
      command("transform", "mask", "maskSensitive", EyeOffIcon, maskSensitive),
      command("actions", "find", "find", SearchIcon, () => {
        const view = editor.current;
        if (view) openSearchPanel(view);
      }),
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
      command("actions", "send-compare", "sendCompare", GitCompareArrowsIcon, () => {
        const value = editor.current?.state.doc.toString();
        if (value?.trim()) sendToCompare(value);
      }),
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
        onCopy={copy}
        onClear={() => {
          replaceInput("", "input.clear");
          focusInput();
        }}
      />

      <TwoPane
        splitKey="json.split"
        resizeLabel={t.resize}
        input={
          <Pane
            title={t.input}
            actions={
              text &&
              !failure && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto font-normal text-ink-muted"
                  onClick={formatInput}
                  aria-keyshortcuts="Shift+Alt+F"
                  title="Shift+Alt+F"
                >
                  {t.formatInput}
                </Button>
              )
            }
          >
            <div className="relative min-h-0 flex-1">
              <InputEditor
                viewRef={editor}
                label={t.input}
                wrap={!large}
                language={grammar}
                error={failure?.error ?? null}
                onChange={(next, isImmediate) => {
                  immediate.current = isImmediate;
                  typed.current = !isImmediate;
                  setText(next);
                }}
              />
              {!text && (
                <EmptyState title={t.paste} hint={t.hint}>
                  <Button variant="link" onClick={() => replaceInput(SAMPLE, "input.load")}>
                    {t.sample}
                  </Button>
                  <Button variant="link" onClick={() => filePicker.current?.click()}>
                    {t.dropFile}
                  </Button>
                </EmptyState>
              )}
              {cardOpen && failure && (
                <JsonErrorCard
                  error={failure.error}
                  canRepair={!!failure.repair}
                  onRepair={repair}
                  t={t}
                />
              )}
            </div>
          </Pane>
        }
        output={
          <Pane
            title={t.output}
            data-pane="output"
            actions={
              <>
                {sorted && <span className="truncate type-caption">{t.sortedNote}</span>}
                {view === "tree" && query?.path && (
                  <span className="truncate type-caption">{t.readOnlyQuery}</span>
                )}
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
                <TreeView
                  rows={output.tree}
                  t={t}
                  lang={lang}
                  // Rows of a query result or of an older input do not point into this document
                  onEdit={
                    !query?.path && !failure && answer?.text === text ? editDocument : undefined
                  }
                  onCopy={copyNode}
                />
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
        }
      />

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
