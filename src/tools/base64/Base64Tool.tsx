import type { EditorView } from "@codemirror/view";
import {
  ArrowRightLeftIcon,
  BinaryIcon,
  CopyIcon,
  EraserIcon,
  FileTextIcon,
  FolderOpenIcon,
  LinkIcon,
  LockIcon,
  LockOpenIcon,
} from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { useToolCommands, type Command } from "@/app/commands";
import { usePreferences } from "@/app/preferences";
import { CopyButton } from "@/components/CopyButton";
import { InputEditor, replaceDoc } from "@/components/editor/InputEditor";
import { OutputEditor } from "@/components/editor/OutputEditor";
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
import { fill, formatBytes } from "@/lib/i18n";
import { load, save } from "@/lib/storage";
import type { ToolProps } from "@/tools/types";

import { convert, type Codec, type Direction } from "./engine/convert";
import { base64Strings, type Base64Strings } from "./strings";

const SAMPLES: Record<Codec, Record<Direction, string>> = {
  base64: { encode: "Merhaba, dünya! 👋", decode: "TWVyaGFiYSwgZMO8bnlhISDwn5GL" },
  url: {
    encode: "name=Ada Lovelace&city=İstanbul",
    decode: "name%3DAda%20Lovelace%26city%3D%C4%B0stanbul",
  },
};

const size = (text: string) => new TextEncoder().encode(text).length;

export default function Base64Tool({ active }: ToolProps) {
  const { lang } = usePreferences();
  const t = base64Strings[lang];
  const editor = useRef<EditorView>(null);
  const filePicker = useRef<HTMLInputElement>(null);
  const typed = useRef(false);

  const [text, setText] = useState("");
  const [codec, setCodec] = useState<Codec>(() =>
    load("base64.codec", "base64", (v) => v === "base64" || v === "url"),
  );
  const [direction, setDirection] = useState<Direction>(() =>
    load("base64.direction", "encode", (v) => v === "encode" || v === "decode"),
  );
  const [urlSafe, setUrlSafe] = useState(false);
  const [wholeUrl, setWholeUrl] = useState(false);

  // A large input must not hold up typing
  const source = useDeferredValue(text);
  const result = useMemo(
    () => (source ? convert(source, { codec, direction, urlSafe, wholeUrl }) : null),
    [source, codec, direction, urlSafe, wholeUrl],
  );
  const good = useLastGood(result);
  const failure = result && !result.ok ? result : null;
  const cardOpen = useErrorCard(!!failure, source, typed);
  const output = good?.text ?? "";

  const location = useMemo(() => {
    if (failure?.at == null) return null;
    const lines = source.slice(0, failure.at).split("\n");
    return fill(t.location, { line: lines.length, column: lines.at(-1)!.length + 1 });
  }, [failure, source, t]);
  const sizes = useMemo(() => [size(source), size(output)] as const, [source, output]);

  const note =
    codec === "base64" ? direction === "encode" && urlSafe && t.urlSafe : wholeUrl && t.wholeUrl;

  useEffect(() => {
    if (active) editor.current?.focus();
  }, [active]);

  const focusInput = () => editor.current?.focus();

  function replaceInput(next: string, userEvent: string) {
    if (editor.current) replaceDoc(editor.current, next, userEvent);
    focusInput();
  }

  const chooseCodec = (next: Codec) => {
    setCodec(next);
    save("base64.codec", next);
  };
  const chooseDirection = (next: Direction) => {
    setDirection(next);
    save("base64.direction", next);
  };

  async function loadFile(file: File) {
    const content = utf8(new Uint8Array(await file.arrayBuffer()));
    if (content === null) toast.add({ title: t.notText, type: "warning" });
    else replaceInput(content, "input.load");
  }

  function copy() {
    if (!output || failure) {
      toast.add({ title: t.nothing, type: "warning" });
      return Promise.resolve(false);
    }
    return copyText(output, { copied: t.copied, blocked: t.copyBlocked });
  }

  function swap() {
    if (!output || failure) return;
    chooseDirection(direction === "encode" ? "decode" : "encode");
    replaceInput(output, "input.load");
  }

  const clear = () => replaceInput("", "input.clear");
  const loadSample = () => replaceInput(SAMPLES[codec][direction], "input.load");

  useIncoming(active, {
    onFiles: ([file]) => {
      if (file) void loadFile(file);
    },
    onText: (pasted) => replaceInput(pasted, "input.paste"),
  });

  useToolCommands("base64", () => {
    const command = (
      group: Command["group"],
      id: string,
      key: keyof Base64Strings,
      icon: Command["icon"],
      run: () => void,
      checked?: boolean,
    ): Command => ({
      group,
      id,
      label: t[key],
      keywords: [base64Strings.en[key], base64Strings.tr[key]],
      icon,
      run,
      checked,
    });
    const transform = (
      id: string,
      key: keyof Base64Strings,
      icon: Command["icon"],
      run: () => void,
      checked?: boolean,
    ) => command("transform", id, key, icon, run, checked);

    return [
      transform(
        "encode",
        "encode",
        LockIcon,
        () => chooseDirection("encode"),
        direction === "encode",
      ),
      transform(
        "decode",
        "decode",
        LockOpenIcon,
        () => chooseDirection("decode"),
        direction === "decode",
      ),
      transform("swap", "swap", ArrowRightLeftIcon, swap),
      transform("url-safe", "urlSafe", BinaryIcon, () => setUrlSafe((v) => !v), urlSafe),
      transform("whole-url", "wholeUrl", LinkIcon, () => setWholeUrl((v) => !v), wholeUrl),
      command("actions", "copy", "copy", CopyIcon, copy),
      command("actions", "clear", "clear", EraserIcon, clear),
      command("actions", "sample", "sample", FileTextIcon, loadSample),
      command("actions", "open", "openFile", FolderOpenIcon, () => filePicker.current?.click()),
    ];
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Toolbar>
        <Segmented
          label={t.codec}
          value={codec}
          onChange={chooseCodec}
          options={[
            { value: "base64", label: "Base64" },
            { value: "url", label: "URL" },
          ]}
        />
        <Segmented
          label={t.direction}
          value={direction}
          onChange={chooseDirection}
          options={[
            { value: "encode", label: t.encode },
            { value: "decode", label: t.decode },
          ]}
        />
        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" onClick={swap} disabled={!output || !!failure}>
            <ArrowRightLeftIcon data-icon="inline-start" />
            {t.swap}
          </Button>
          <CopyButton variant="outline" onCopy={copy} disabled={!output || !!failure}>
            {t.copy}
          </CopyButton>
          <Button variant="ghost" onClick={clear}>
            {t.clear}
          </Button>
        </div>
      </Toolbar>

      <TwoPane
        splitKey="base64.split"
        resizeLabel={t.resize}
        input={
          <Pane title={t.input}>
            <div className="relative min-h-0 flex-1">
              <InputEditor
                viewRef={editor}
                label={t.input}
                wrap
                error={failure?.at == null ? null : { from: failure.at, to: failure.at + 1 }}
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
                  <Button variant="link" onClick={() => filePicker.current?.click()}>
                    {t.openFile}
                  </Button>
                </EmptyState>
              )}
              {cardOpen && failure && (
                <ErrorCard title={location ?? t.cannotConvert}>
                  <p>{t[failure.error === "notText" ? "binary" : failure.error]}</p>
                </ErrorCard>
              )}
            </div>
          </Pane>
        }
        output={
          <Pane
            title={t.output}
            data-pane="output"
            actions={note && <span className="truncate type-caption">{note}</span>}
          >
            <div className={`min-h-0 flex-1 ${failure ? "opacity-50" : ""}`}>
              {good && <OutputEditor value={good.text} language="text" wrap label={t.output} />}
            </div>
          </Pane>
        }
      />

      <StatusBar>
        {source && (
          <>
            <span>{fill(t.inputSize, { value: formatBytes(lang, sizes[0]) })}</span>
            {!failure && <span>{fill(t.outputSize, { value: formatBytes(lang, sizes[1]) })}</span>}
          </>
        )}
        <span className="ml-auto max-sm:hidden">UTF-8</span>
      </StatusBar>

      <input
        ref={filePicker}
        type="file"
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
