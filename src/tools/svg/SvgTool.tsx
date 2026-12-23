import type { EditorView } from "@codemirror/view";
import {
  BinaryIcon,
  CopyIcon,
  EraserIcon,
  FileTextIcon,
  FolderOpenIcon,
  LinkIcon,
} from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { useToolCommands, type Command } from "@/app/commands";
import { usePreferences } from "@/app/preferences";
import { CopyButton } from "@/components/CopyButton";
import { InputEditor, replaceDoc } from "@/components/editor/InputEditor";
import { EmptyState } from "@/components/EmptyState";
import { ErrorCard } from "@/components/ErrorCard";
import { Pane } from "@/components/Pane";
import { StatusBar } from "@/components/StatusBar";
import { Segmented, Toolbar } from "@/components/Toolbar";
import { TwoPane } from "@/components/TwoPane";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { copyText } from "@/hooks/copyText";
import { useErrorCard } from "@/hooks/useErrorCard";
import { useIncoming } from "@/hooks/useIncoming";
import { useLastGood } from "@/hooks/useLastGood";
import { utf8 } from "@/lib/base64";
import { fill, formatBytes, formatNumber } from "@/lib/i18n";
import { load, save } from "@/lib/storage";
import type { ToolProps } from "@/tools/types";

import { encodeSvg, prepareSvg, type Encoding, type Note } from "./engine/svg";
import { svgStrings, type SvgStrings } from "./strings";

import "./svg.css";

const SAMPLE = `<svg viewBox="0 0 24 24" fill="none" stroke="#5a5bd8" stroke-width="2">
  <circle cx="12" cy="12" r="9" />
  <path d="m8 12 3 3 5-6" />
</svg>`;

/** Nobody reads Base64, and megabytes of it would slow the page down */
const SHOWN = 600;

const size = (text: string) => new TextEncoder().encode(text).length;

export default function SvgTool({ active }: ToolProps) {
  const { lang } = usePreferences();
  const t = svgStrings[lang];
  const editor = useRef<EditorView>(null);
  const filePicker = useRef<HTMLInputElement>(null);
  const typed = useRef(false);

  const [text, setText] = useState("");
  const [encoding, setEncoding] = useState<Encoding>(() =>
    load("svg.encoding", "base64", (v) => v === "base64" || v === "url"),
  );
  // The Data URI the browser could not draw
  const [undrawable, setUndrawable] = useState("");

  // A large input must not hold up typing
  const source = useDeferredValue(text);
  const result = useMemo(() => {
    if (!source.trim()) return null;
    const prepared = prepareSvg(source);
    return prepared.ok ? { ...prepared, ...encodeSvg(prepared.svg, encoding) } : prepared;
  }, [source, encoding]);
  const good = useLastGood(result);
  const broken = !!result?.ok && result.dataUri === undrawable;
  const failure = result && !result.ok ? result.error : broken ? "broken" : null;
  const cardOpen = useErrorCard(!!failure, source, typed);

  useEffect(() => {
    if (active) editor.current?.focus();
  }, [active]);

  const focusInput = () => editor.current?.focus();

  function replaceInput(next: string, userEvent: string) {
    if (editor.current) replaceDoc(editor.current, next, userEvent);
    focusInput();
  }

  const chooseEncoding = (next: Encoding) => {
    setEncoding(next);
    save("svg.encoding", next);
  };

  async function loadFile(file: File) {
    const content = utf8(new Uint8Array(await file.arrayBuffer()));
    if (content === null) toast.add({ title: t.notText, type: "warning" });
    else replaceInput(content, "input.load");
  }

  const outputs = [
    { id: "css", label: "CSS url()", action: t.copyCss, value: good?.cssUrl },
    { id: "data-uri", label: "Data URI", action: t.copyDataUri, value: good?.dataUri },
    { id: "base64", label: "Base64", action: t.copyBase64, value: good?.base64 },
  ];

  function copy(value: string | undefined) {
    if (!value || failure) {
      toast.add({ title: t.nothing, type: "warning" });
      return Promise.resolve(false);
    }
    return copyText(value, { copied: t.copied, blocked: t.copyBlocked });
  }

  const clear = () => replaceInput("", "input.clear");
  const loadSample = () => replaceInput(SAMPLE, "input.load");
  const open = () => filePicker.current?.click();

  useIncoming(active, {
    onFiles: ([file]) => {
      if (file) void loadFile(file);
    },
    onText: (pasted) => replaceInput(pasted, "input.paste"),
  });

  useToolCommands("svg", () => {
    const command = (
      id: string,
      key: keyof SvgStrings,
      icon: Command["icon"],
      run: () => void,
      group: Command["group"] = "actions",
      checked?: boolean,
    ): Command => ({
      group,
      checked,
      id,
      label: t[key],
      keywords: [svgStrings.en[key], svgStrings.tr[key]],
      icon,
      run,
    });
    const use = (value: Encoding, key: keyof SvgStrings, icon: Command["icon"]) =>
      command(
        `use-${value}`,
        key,
        icon,
        () => chooseEncoding(value),
        "transform",
        encoding === value,
      );
    return [
      use("base64", "useBase64", BinaryIcon),
      use("url", "useUrl", LinkIcon),
      command("copy-css", "copyCss", CopyIcon, () => copy(good?.cssUrl)),
      command("copy-data-uri", "copyDataUri", CopyIcon, () => copy(good?.dataUri)),
      command("copy-base64", "copyBase64", CopyIcon, () => copy(good?.base64)),
      command("clear", "clear", EraserIcon, clear),
      command("sample", "sample", FileTextIcon, loadSample),
      command("open", "openFile", FolderOpenIcon, open),
    ];
  });

  const note = (item: Note) => {
    if (item.kind === "namespace") return t.namespace;
    if (item.kind === "first") return fill(t.first, { n: formatNumber(lang, item.count) });
    const made = item.id ? fill(t.sprite, { id: item.id }) : t.spriteNoId;
    return item.count > 1
      ? `${made}. ${fill(t.symbols, { n: formatNumber(lang, item.count) })}`
      : made;
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Toolbar>
        <Segmented
          label={t.encoding}
          value={encoding}
          onChange={chooseEncoding}
          options={[
            { value: "base64", label: "Base64" },
            { value: "url", label: t.urlEncoded },
          ]}
        />
        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" onClick={open}>
            <FolderOpenIcon data-icon="inline-start" />
            {t.openFile}
          </Button>
          <Button variant="ghost" onClick={clear}>
            {t.clear}
          </Button>
        </div>
      </Toolbar>

      <TwoPane
        splitKey="svg.split"
        resizeLabel={t.resize}
        input={
          <Pane title={t.input}>
            <div className="relative min-h-0 flex-1">
              <InputEditor
                viewRef={editor}
                label={t.input}
                wrap
                onChange={(next, immediate) => {
                  typed.current = !immediate;
                  setText(next);
                }}
              />
              {!text && (
                <EmptyState title={t.paste} hint={t.hint}>
                  <Button variant="link" onClick={loadSample}>
                    {t.sample}
                  </Button>
                  <Button variant="link" onClick={open}>
                    {t.openFile}
                  </Button>
                </EmptyState>
              )}
              {cardOpen && failure && (
                <ErrorCard title={t.cannot}>
                  <p>{t[failure]}</p>
                </ErrorCard>
              )}
            </div>
          </Pane>
        }
        output={
          <Pane title={t.output} data-pane="output">
            {good && (
              <div
                className={`flex min-h-0 flex-1 scroll-thin flex-col gap-4 overflow-y-auto p-3 ${failure ? "opacity-50" : ""}`}
              >
                {good.notes.map((item) => (
                  <p key={item.kind} className="type-small text-ink-muted">
                    {note(item)}
                  </p>
                ))}
                <div className="svg-preview flex h-40 shrink-0 items-center justify-center rounded-md border p-4">
                  {/* Drawn from the Data URI, so it is what the output really shows */}
                  <img
                    key={good.dataUri}
                    src={good.dataUri}
                    alt={t.preview}
                    className={`size-full object-contain ${good.dataUri === undrawable ? "invisible" : ""}`}
                    onError={() => setUndrawable(good.dataUri)}
                  />
                </div>
                {outputs.map(({ id, label, action, value }) => (
                  <section key={id} aria-label={label} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <h3 className="type-small font-medium">{label}</h3>
                      <span className="type-caption text-ink-muted tabular-nums">
                        {formatBytes(lang, size(value!))}
                      </span>
                      <CopyButton
                        variant="outline"
                        size="sm"
                        className="ml-auto"
                        onCopy={() => copy(value)}
                        disabled={!!failure}
                        aria-label={action}
                      >
                        {t.copy}
                      </CopyButton>
                    </div>
                    <p className="line-clamp-3 shrink-0 rounded-md bg-surface-sunken px-2 py-1 type-code break-all text-ink-secondary">
                      {value!.length > SHOWN ? `${value!.slice(0, SHOWN)}…` : value}
                    </p>
                  </section>
                ))}
              </div>
            )}
          </Pane>
        }
      />

      <StatusBar>
        {good && !failure && (
          <>
            <span>{fill(t.svgSize, { value: formatBytes(lang, size(good.svg)) })}</span>
            <span>{fill(t.uriSize, { value: formatBytes(lang, good.dataUri.length) })}</span>
          </>
        )}
      </StatusBar>

      <input
        ref={filePicker}
        type="file"
        accept=".svg,image/svg+xml"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void loadFile(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}
