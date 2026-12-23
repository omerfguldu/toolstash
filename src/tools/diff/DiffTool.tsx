import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { undo } from "@codemirror/commands";
import { json } from "@codemirror/lang-json";
import { EditorView, keymap } from "@codemirror/view";
import { cn } from "cn";
import {
  ArrowDownAZIcon,
  ArrowDownIcon,
  ArrowLeftRightIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CircleCheckIcon,
  CircleXIcon,
  CopyIcon,
  EraserIcon,
  FileTextIcon,
  FilterIcon,
  FolderOpenIcon,
  PanelTopIcon,
  TextCursorInputIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import { useToolCommands, type Command } from "@/app/commands";
import { usePreferences } from "@/app/preferences";
import { InputEditor, replaceDoc } from "@/components/editor/InputEditor";
import { EmptyState } from "@/components/EmptyState";
import { JsonErrorCard } from "@/components/JsonErrorCard";
import { StatusBadge, StatusBar } from "@/components/StatusBar";
import { Toolbar } from "@/components/Toolbar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { copyText } from "@/hooks/copyText";
import { useIsMobile } from "@/hooks/use-mobile";
import { useErrorCard } from "@/hooks/useErrorCard";
import { useIncoming } from "@/hooks/useIncoming";
import { fill, formatNumber } from "@/lib/i18n";
import { joinLines, toLines } from "@/lib/json/format";
import { jsonPath } from "@/lib/json/path";
import { readJson } from "@/lib/json/tokens";
import { load, save } from "@/lib/storage";
import type { ToolProps } from "@/tools/types";

import { Result, type Jump } from "./components/Result";
import { Rules } from "./components/Rules";
import { SideHead } from "./components/SideHead";
import type { Rules as RuleSet } from "./engine/match";
import type { Side } from "./engine/process";
import { diffStrings, type DiffStrings } from "./strings";
import { LARGE_INPUT, useCompare } from "./useCompare";

const SAMPLES = [
  '{"requestId":"a91f","users":[{"id":1,"name":"Ada","role":"admin","age":"36","tags":["a","b"]},{"id":2,"name":"Alan","role":"editor","age":41}],"meta":{"total":2,"page":1}}',
  '{"requestId":"c07b","users":[{"id":2,"name":"Alan","role":"editor","age":41},{"id":1,"name":"Ada Lovelace","role":"admin","age":36,"active":true,"tags":["a","b"]},{"id":3,"name":"Grace","role":"viewer","age":45}],"meta":{"total":3}}',
] as const;

const DEFAULT_RULES: RuleSet = { ignoreOrder: false, sortKeys: false, match: "auto" };
const isRules = (v: unknown) =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as RuleSet).ignoreOrder === "boolean" &&
  typeof (v as RuleSet).sortKeys === "boolean" &&
  typeof (v as RuleSet).match === "string";

const grammar = [json(), closeBrackets(), keymap.of(closeBracketsKeymap)];
const SIDES = [0, 1] as const;
type Index = (typeof SIDES)[number];

/** The inputs never push the result under this, and never get smaller than this */
const MIN_INPUTS = 120;
const MIN_RESULT = 160;

export default function DiffTool({ active }: ToolProps) {
  const { lang } = usePreferences();
  const t: DiffStrings = diffStrings[lang];
  const mobile = useIsMobile();

  const source = useRef<EditorView>(null);
  const target = useRef<EditorView>(null);
  const editors = [source, target];
  const sourcePicker = useRef<HTMLInputElement>(null);
  const targetPicker = useRef<HTMLInputElement>(null);
  const pickers = [sourcePicker, targetPicker];
  const area = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  // Whether the next run skips the typing delay
  const immediate = useRef(true);
  const sourceTyped = useRef(false);
  const targetTyped = useRef(false);
  const typed = [sourceTyped, targetTyped];
  // Set when a whole side arrives at once: the inputs then make way for the result
  const collapse = useRef(false);
  const contents = useRef(["", ""]);

  const [texts, setTexts] = useState<[string, string]>(["", ""]);
  const [names, setNames] = useState<[string | null, string | null]>([null, null]);
  const [rules, setRules] = useState<RuleSet>(() => load("diff.rules", DEFAULT_RULES, isRules));
  const [onlyDifferences, setOnlyDifferences] = useState(() =>
    load("diff.onlyDifferences", true, (v) => typeof v === "boolean"),
  );
  const [open, setOpen] = useState(true);
  const [height, setHeight] = useState(() =>
    load("diff.inputs", 240, (v) => typeof v === "number"),
  );
  const [dragging, setDragging] = useState(false);
  const [opened, setOpened] = useState<Set<number>>(new Set());
  const [showSame, setShowSame] = useState(false);
  const [current, setCurrent] = useState(-1);
  const [jumpTo, setJumpTo] = useState<Jump | null>(null);
  const [menu, setMenu] = useState<{ entry: number; anchor: HTMLElement } | null>(null);

  const { answer, lastDiff } = useCompare(texts[0], texts[1], rules, immediate, (result) => {
    if (result.diff) {
      if (collapse.current) setOpen(false);
      collapse.current = false;
    } else if (result.source.status !== "ok" || result.target.status !== "ok") setOpen(true);
  });

  const answered = !!answer && answer.source === texts[0] && answer.target === texts[1];
  const sides: (Side | null)[] = SIDES.map((i) => {
    if (!texts[i].trim()) return { status: "empty" };
    return (i ? answer?.result.target : answer?.result.source) ?? null;
  });
  const broken = sides.some((side) => side?.status === "error");
  const filled = !!texts[0].trim() && !!texts[1].trim();
  const diff = filled ? (answer?.result.diff ?? (broken ? lastDiff : null)) : null;
  const stale = !!diff && !answer?.result.diff;
  const count = diff?.differences.length ?? 0;

  // A new comparison starts folded and before the first difference
  const [seen, setSeen] = useState(diff);
  if (seen !== diff) {
    setSeen(diff);
    setOpened(new Set());
    setShowSame(false);
    setCurrent(-1);
    setJumpTo(null);
    setMenu(null);
  }

  const sourceCard = useErrorCard(answered && sides[0]?.status === "error", texts[0], sourceTyped);
  const targetCard = useErrorCard(answered && sides[1]?.status === "error", texts[1], targetTyped);
  const cards = [sourceCard, targetCard];

  const labels = [t.source, t.target];
  const inputsShown = !diff || open;
  const resultShown = !!diff && !(mobile && open);

  function replaceSide(i: Index, text: string, name: string | null, userEvent = "input.load") {
    const view = editors[i]!.current;
    if (!view) return;
    collapse.current = true;
    replaceDoc(view, text, userEvent);
    setNames((was) => (i ? [was[0], name] : [name, was[1]]));
  }

  async function loadFile(i: Index, file: File) {
    const content = await file.text();
    replaceSide(i, content.replace(/^\uFEFF/, ""), file.name);
  }

  /** Where something new goes: the empty side, the source first */
  const freeSide = (): Index => (contents.current[0]!.trim() ? 1 : 0);

  /** Confirms a change to one input and offers to take it back */
  function offerUndo(i: Index, title: string) {
    const view = editors[i]!.current;
    const changed = view?.state.doc.toString();
    const id = toast.add({
      title,
      type: "success",
      actionProps: {
        children: t.undo,
        onClick: () => {
          if (view && view.state.doc.toString() === changed) undo(view);
          toast.close(id);
        },
      },
    });
  }

  function paste(text: string) {
    const i = freeSide();
    const replacing = !!contents.current[i]!.trim();
    replaceSide(i, text, null, "input.paste");
    if (replacing) offerUndo(i, t.replaced);
  }

  function takeFiles(files: File[]) {
    const [first, second] = files;
    if (first && second) {
      void loadFile(0, first);
      void loadFile(1, second);
    } else if (first) void loadFile(freeSide(), first);
  }

  function repair(i: Index) {
    const side = sides[i];
    const view = editors[i]!.current;
    if (side?.status !== "error" || !side.repair || !view || !answered) return;
    replaceDoc(view, side.repair, "input.repair", view.state.selection.main.head);
    view.focus();
    offerUndo(i, t.repaired);
  }

  function swap() {
    const [a, b] = editors.map((editor) => editor.current);
    if (!a || !b) return;
    const [left, right] = [a.state.doc.toString(), b.state.doc.toString()];
    replaceDoc(a, right, "input.swap");
    replaceDoc(b, left, "input.swap");
    setNames(([x, y]) => [y, x]);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      area.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 160,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      });
    }
  }

  function clear() {
    for (const editor of editors) {
      if (editor.current) replaceDoc(editor.current, "", "input.clear");
    }
    setNames([null, null]);
    setOpen(true);
    collapse.current = false;
    source.current?.focus();
  }

  function changeRules(next: RuleSet) {
    setRules(next);
    save("diff.rules", next);
  }

  function chooseOnlyDifferences(next: boolean) {
    setOnlyDifferences(next);
    setOpened(new Set());
    setShowSame(!next);
    save("diff.onlyDifferences", next);
  }

  function jump(step: 1 | -1) {
    if (!diff || !count || stale) return;
    const next = current < 0 ? (step > 0 ? 0 : count - 1) : (current + step + count) % count;
    setCurrent(next);
    setShowSame(true);
    if (mobile && open) setOpen(false);
    setJumpTo({ row: diff.differences[next]!, stamp: performance.now() });
  }

  function copyValue(range: { from: number; to: number }, text: string) {
    const parsed = readJson(text.slice(range.from, range.to));
    if (!parsed.ok) return;
    void copyText(joinLines(toLines(parsed.toks), "  "), {
      copied: t.copied,
      blocked: t.copyBlocked,
    });
  }

  function showInInput(ranges: ({ from: number; to: number } | null)[]) {
    setOpen(true);
    // The editors need their height before they can scroll to a place
    setTimeout(() => {
      for (const i of SIDES) {
        const view = editors[i]!.current;
        const range = ranges[i];
        if (!view || !range) continue;
        const length = view.state.doc.length;
        view.dispatch({
          selection: { anchor: Math.min(range.from, length), head: Math.min(range.to, length) },
          effects: EditorView.scrollIntoView(Math.min(range.from, length), { y: "center" }),
        });
      }
      (ranges[1] ? target : source).current?.focus();
    }, 280);
  }

  function resize(next: number) {
    const room = (body.current?.clientHeight ?? 640) - MIN_RESULT;
    const fitted = Math.round(Math.max(MIN_INPUTS, Math.min(next, room)));
    setHeight(fitted);
    return fitted;
  }

  function drag(event: ReactPointerEvent<HTMLElement>) {
    const top = body.current?.getBoundingClientRect().top ?? 0;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    setDragging(true);
    let last = height;
    const move = (e: PointerEvent) => (last = resize(e.clientY - top));
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("lostpointercapture", end);
      setDragging(false);
      save("diff.inputs", last);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("lostpointercapture", end);
  }

  useEffect(() => {
    if (active) source.current?.focus();
  }, [active]);

  useIncoming(active, { onFiles: takeFiles, onText: paste });

  const step = useRef(jump);
  useEffect(() => {
    step.current = jump;
  });
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "F8") return;
      event.preventDefault();
      step.current(event.shiftKey ? -1 : 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  useToolCommands("diff", () => {
    const both = (key: keyof DiffStrings) => [diffStrings.en[key], diffStrings.tr[key]];
    const command = (
      group: Command["group"],
      id: string,
      key: keyof DiffStrings,
      icon: Command["icon"],
      run: () => void,
      checked?: boolean,
    ): Command => ({ group, id, label: t[key], keywords: both(key), icon, run, checked });

    return [
      command(
        "view",
        "only",
        "onlyDifferences",
        FilterIcon,
        () => chooseOnlyDifferences(!onlyDifferences),
        onlyDifferences,
      ),
      command("view", "inputs", open ? "hideInputs" : "showInputs", PanelTopIcon, () =>
        setOpen((was) => !was),
      ),
      command(
        "transform",
        "order",
        "ignoreOrder",
        ArrowUpDownIcon,
        () => changeRules({ ...rules, ignoreOrder: !rules.ignoreOrder }),
        rules.ignoreOrder,
      ),
      command(
        "transform",
        "sort",
        "sortKeys",
        ArrowDownAZIcon,
        () => changeRules({ ...rules, sortKeys: !rules.sortKeys }),
        rules.sortKeys,
      ),
      command("transform", "swap", "swap", ArrowLeftRightIcon, swap),
      command("actions", "next", "next", ArrowDownIcon, () => jump(1)),
      command("actions", "previous", "previous", ArrowUpIcon, () => jump(-1)),
      command("actions", "open-source", "openSource", FolderOpenIcon, () =>
        sourcePicker.current?.click(),
      ),
      command("actions", "open-target", "openTarget", FolderOpenIcon, () =>
        targetPicker.current?.click(),
      ),
      command("actions", "sample", "sample", FileTextIcon, () => {
        for (const i of SIDES) replaceSide(i, SAMPLES[i], null);
      }),
      command("actions", "clear", "clear", EraserIcon, clear),
    ];
  });

  const total =
    count === 1 ? t.difference1 : fill(t.differencesN, { n: formatNumber(lang, count) });

  const swapButton = (
    <Button variant="ghost" size="icon-sm" aria-label={t.swap} title={t.swap} onClick={swap}>
      <ArrowLeftRightIcon />
    </Button>
  );

  const head = (i: Index, className?: string) => (
    <SideHead
      label={labels[i]!}
      name={names[i]!}
      side={sides[i]!}
      onOpen={inputsShown ? () => pickers[i]!.current?.click() : undefined}
      t={t}
      lang={lang}
      className={className}
    />
  );

  const navigator = diff && (
    <>
      <span className="type-caption text-ink-secondary tabular-nums" aria-live="polite">
        {current < 0 || !count
          ? total
          : fill(t.position, { i: current + 1, n: formatNumber(lang, count) })}
      </span>
      <span className="flex">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t.previous}
          title={`${t.previous} (Shift+F8)`}
          disabled={!count || stale}
          onClick={() => jump(-1)}
        >
          <ChevronUpIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t.next}
          title={`${t.next} (F8)`}
          disabled={!count || stale}
          onClick={() => jump(1)}
        >
          <ChevronDownIcon />
        </Button>
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="font-normal"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {t.inputs}
        <ChevronDownIcon
          data-icon="inline-end"
          className={cn("transition-transform duration-[220ms] ease-drawer", open && "rotate-180")}
        />
      </Button>
    </>
  );

  const added = diff?.counts;
  const summary = added && [
    { key: "add", sign: "+", colour: "text-success", n: added.added, text: t.addedN },
    { key: "rem", sign: "−", colour: "text-error", n: added.removed, text: t.removedN },
    {
      key: "chg",
      sign: "~",
      colour: "text-warning",
      n: added.changed,
      text: added.types ? t.changedTypesN : t.changedN,
    },
    { key: "mov", sign: "↕", colour: "text-ink-secondary", n: added.moved, text: t.movedN },
  ];
  const failed = SIDES.find((i) => sides[i]?.status === "error");

  function status() {
    if (failed !== undefined) {
      const side = sides[failed] as Extract<Side, { status: "error" }>;
      return (
        <StatusBadge tone="error" icon={CircleXIcon}>
          {fill(t.errorAt, {
            side: labels[failed]!,
            line: side.error.line,
            column: side.error.column,
          })}
        </StatusBadge>
      );
    }
    if (diff) {
      if (!count) {
        return (
          <StatusBadge tone="success" icon={CircleCheckIcon}>
            {t.noDifferences}
          </StatusBadge>
        );
      }
      return summary!.map(
        (item) =>
          item.n > 0 && (
            <span key={item.key} className="flex items-center gap-1">
              <b className={cn("font-semibold", item.colour)} aria-hidden>
                {item.sign}
              </b>
              <span className="max-md:sr-only">
                {fill(item.text, {
                  n: formatNumber(lang, item.n),
                  types: formatNumber(lang, added!.types),
                })}
              </span>
              <span className="md:hidden" aria-hidden>
                {formatNumber(lang, item.n)}
              </span>
            </span>
          ),
      );
    }
    const has = SIDES.map((i) => sides[i]?.status === "ok");
    if (!has[0] && !has[1]) return <span>{t.bothWaiting}</span>;
    return (
      <>
        {SIDES.map(
          (i) =>
            has[i] && (
              <StatusBadge key={i} tone="success" icon={CircleCheckIcon}>
                {i ? t.targetValid : t.sourceValid}
              </StatusBadge>
            ),
        )}
        {!has[0] && <span>{t.sourceWaiting}</span>}
        {!has[1] && <span>{t.targetWaiting}</span>}
      </>
    );
  }

  const menuEntry = menu && diff ? diff.entries[menu.entry] : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Toolbar>
        <Button
          variant="outline"
          aria-pressed={onlyDifferences}
          disabled={!diff}
          onClick={() => chooseOnlyDifferences(!onlyDifferences)}
          className="aria-pressed:border-hairline-strong aria-pressed:bg-surface-sunken"
        >
          <CheckIcon
            data-icon="inline-start"
            className={onlyDifferences ? "text-accent-text" : "opacity-25"}
          />
          {t.onlyDifferences}
        </Button>
        <Rules rules={rules} fields={diff?.fields ?? []} onChange={changeRules} t={t} />
        <Button
          variant="ghost"
          className="ml-auto"
          disabled={!texts[0] && !texts[1]}
          onClick={clear}
        >
          {t.clear}
        </Button>
      </Toolbar>

      <div ref={area} className="flex min-h-0 flex-1 flex-col">
        {/* The file line of both sides, and the header of the result */}
        {!(mobile && inputsShown) && (
          <div className="shrink-0 border-b">
            <div className="grid h-9 grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)] items-center max-md:h-11">
              <div className="group/side min-w-0">{head(0)}</div>
              <div className="flex justify-center">{swapButton}</div>
              <div className="flex min-w-0 items-center justify-between gap-2 pr-1">
                <div className="group/side min-w-0 flex-1">{head(1)}</div>
                {!mobile && navigator}
              </div>
            </div>
            {mobile && diff && (
              <div className="flex h-11 items-center justify-end gap-2 border-t pr-1">
                {navigator}
              </div>
            )}
          </div>
        )}

        <div ref={body} className="flex min-h-0 flex-1 flex-col">
          {/* Both editors stay mounted, so their text and history survive being folded away */}
          <div
            inert={!inputsShown}
            className={cn(
              "flex min-h-0 overflow-hidden max-md:flex-col",
              !dragging &&
                "transition-[height,visibility] duration-[260ms] ease-drawer motion-reduce:transition-none",
              !inputsShown && "invisible",
            )}
            style={{
              height: !inputsShown ? 0 : !diff || mobile ? "100%" : height,
              flexShrink: !diff || mobile ? 1 : 0,
            }}
          >
            {SIDES.map((i) => (
              <div key={i} className="contents">
                {i === 1 && (
                  <div className="flex w-7 shrink-0 justify-center border-x max-md:h-11 max-md:w-full max-md:items-center max-md:border-x-0 max-md:border-y">
                    <span className="md:hidden">{swapButton}</span>
                  </div>
                )}
                <div className="group/side flex min-h-0 min-w-0 flex-1 flex-col border border-transparent focus-within:border-hairline-strong">
                  {mobile && head(i, "shrink-0 border-b")}
                  <div className="relative min-h-0 flex-1">
                    <InputEditor
                      viewRef={editors[i]!}
                      label={labels[i]!}
                      wrap={texts[i].length < LARGE_INPUT}
                      language={grammar}
                      error={
                        sides[i]?.status === "error"
                          ? (sides[i] as Extract<Side, { status: "error" }>).error
                          : null
                      }
                      onChange={(next, isImmediate) => {
                        immediate.current = isImmediate;
                        typed[i]!.current = !isImmediate;
                        if (!isImmediate) collapse.current = false;
                        else if (!contents.current[i]!.trim() && next.trim()) {
                          collapse.current = true;
                        }
                        contents.current[i] = next;
                        setTexts((was) => (i ? [was[0], next] : [next, was[1]]));
                        if (!next) setNames((was) => (i ? [was[0], null] : [null, was[1]]));
                      }}
                    />
                    {!texts[i] && (
                      <EmptyState
                        title={i ? t.pasteTarget : t.pasteSource}
                        // The same line on both sides, unseen on one, keeps the headlines level
                        hint={
                          <span className={i && !mobile ? "invisible" : undefined}>
                            {t.autoHint}
                          </span>
                        }
                      >
                        <Button variant="link" onClick={() => replaceSide(i, SAMPLES[i], null)}>
                          {t.sample}
                        </Button>
                        <Button variant="link" onClick={() => pickers[i]!.current?.click()}>
                          {t.dropFile}
                        </Button>
                      </EmptyState>
                    )}
                    {cards[i] && sides[i]?.status === "error" && (
                      <JsonErrorCard
                        error={(sides[i] as Extract<Side, { status: "error" }>).error}
                        canRepair={!!(sides[i] as Extract<Side, { status: "error" }>).repair}
                        onRepair={() => repair(i)}
                        t={t}
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {diff && open && !mobile && (
            <div
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a splitter is focusable and draggable
              role="separator"
              aria-orientation="horizontal"
              aria-label={t.resizeInputs}
              aria-valuenow={height}
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
              tabIndex={0}
              onPointerDown={drag}
              onKeyDown={(event) => {
                if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                event.preventDefault();
                save("diff.inputs", resize(height + (event.key === "ArrowUp" ? -16 : 16)));
              }}
              className="relative z-10 h-px shrink-0 cursor-row-resize touch-none bg-hairline-strong before:absolute before:inset-x-0 before:-top-1 before:h-2 after:absolute after:top-[-2px] after:left-1/2 after:h-[5px] after:w-8 after:-translate-x-1/2 after:rounded-full after:bg-hairline-strong"
            />
          )}

          {mobile && diff && open && (
            <div className="shrink-0 border-t p-2">
              <Button variant="outline" className="w-full" onClick={() => setOpen(false)}>
                {fill(t.showResult, { n: total })}
              </Button>
            </div>
          )}

          {resultShown &&
            (!count && onlyDifferences && !showSame ? (
              <div className="appear flex min-h-0 flex-1 flex-col items-center justify-center gap-1 px-6 text-center">
                <p className="type-heading">{t.noDifferences}</p>
                <p className="max-w-[52ch] type-small text-ink-muted">{t.sameHint}</p>
                <Button variant="link" onClick={() => setShowSame(true)}>
                  {t.showAll}
                </Button>
              </div>
            ) : (
              <Result
                diff={diff}
                onlyDifferences={onlyDifferences}
                opened={opened}
                onUnfold={(from) => setOpened((was) => new Set(was).add(from))}
                jump={jumpTo}
                onMenu={(entry, anchor) => setMenu({ entry, anchor })}
                unified={mobile}
                dimmed={stale}
                t={t}
                lang={lang}
              />
            ))}
        </div>
      </div>

      <StatusBar>{status()}</StatusBar>

      {/* One menu for every row, opened next to the button that asked */}
      <DropdownMenu
        open={!!menuEntry}
        onOpenChange={(next) => {
          if (!next) setMenu(null);
        }}
      >
        <DropdownMenuContent
          anchor={menu?.anchor}
          align="end"
          className="min-w-55"
          finalFocus={() => menu?.anchor.closest<HTMLElement>("[data-row]") ?? true}
        >
          {menuEntry && (
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="h-8 gap-2 px-2"
                onClick={() =>
                  void copyText(jsonPath(menuEntry.path), {
                    copied: t.copied,
                    blocked: t.copyBlocked,
                  })
                }
              >
                <CopyIcon />
                {t.copyPath}
              </DropdownMenuItem>
              {SIDES.map((i) => {
                const range = i ? menuEntry.b : menuEntry.a;
                return (
                  range && (
                    <DropdownMenuItem
                      key={i}
                      className="h-8 gap-2 px-2"
                      onClick={() => copyValue(range, texts[i])}
                    >
                      <CopyIcon />
                      {i ? t.copyTarget : t.copySource}
                    </DropdownMenuItem>
                  )
                );
              })}
              <DropdownMenuItem
                className="h-8 gap-2 px-2"
                onClick={() => showInInput([menuEntry.a, menuEntry.b])}
              >
                <TextCursorInputIcon />
                {t.showInInput}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {SIDES.map((i) => (
        <input
          key={i}
          ref={pickers[i]}
          type="file"
          accept=".json,.txt,application/json,text/plain"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void loadFile(i, file);
            event.target.value = "";
          }}
        />
      ))}
    </div>
  );
}
