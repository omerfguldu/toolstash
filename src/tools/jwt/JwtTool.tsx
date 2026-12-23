import type { EditorView } from "@codemirror/view";
import {
  CircleCheckIcon,
  ClockIcon,
  CopyIcon,
  EraserIcon,
  FileTextIcon,
  FolderOpenIcon,
  InfinityIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { useToolCommands, type Command } from "@/app/commands";
import { usePreferences } from "@/app/preferences";
import { CopyButton } from "@/components/CopyButton";
import { InputEditor, replaceDoc } from "@/components/editor/InputEditor";
import { OutputEditor } from "@/components/editor/OutputEditor";
import { EmptyState } from "@/components/EmptyState";
import { ErrorCard } from "@/components/ErrorCard";
import { Pane } from "@/components/Pane";
import { StatusBadge, StatusBar } from "@/components/StatusBar";
import { Toolbar } from "@/components/Toolbar";
import { TwoPane } from "@/components/TwoPane";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { copyText } from "@/hooks/copyText";
import { useErrorCard } from "@/hooks/useErrorCard";
import { useIncoming } from "@/hooks/useIncoming";
import { useLastGood } from "@/hooks/useLastGood";
import { encodeBase64 } from "@/lib/base64";
import { fill } from "@/lib/i18n";
import type { ToolProps } from "@/tools/types";

import { decodeJwt, relativeTime, statusOf } from "./engine/decode";
import { jwtStrings, type JwtStrings } from "./strings";

const BADGES = {
  expired: ["error", TriangleAlertIcon],
  notYet: ["warning", ClockIcon],
  active: ["success", CircleCheckIcon],
  noExpiry: ["neutral", InfinityIcon],
} as const;

/** A token that expires an hour from now, so the sample always looks alive */
function sampleToken() {
  const now = Math.floor(Date.now() / 1000);
  const part = (value: object) =>
    encodeBase64(new TextEncoder().encode(JSON.stringify(value)), true);
  return [
    part({ alg: "HS256", typ: "JWT" }),
    part({ sub: "1234567890", name: "Ada Lovelace", role: "admin", iat: now, exp: now + 3600 }),
    "sample-signature",
  ].join(".");
}

export default function JwtTool({ active }: ToolProps) {
  const { lang } = usePreferences();
  const t = jwtStrings[lang];
  const editor = useRef<EditorView>(null);
  const filePicker = useRef<HTMLInputElement>(null);
  const typed = useRef(false);

  const [text, setText] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const result = useMemo(() => (text.trim() ? decodeJwt(text) : null), [text]);
  const good = useLastGood(result);
  const failure = result && !result.ok ? result.error : null;
  const cardOpen = useErrorCard(!!failure, text, typed);
  const status = good && !failure ? statusOf(good.times, now) : null;

  const dates = useMemo(
    () => new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "medium" }),
    [lang],
  );

  // Keeps "in 5 minutes" and the expired badge honest while the tool is on screen
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, [active]);

  useEffect(() => {
    if (active) editor.current?.focus();
  }, [active]);

  const focusInput = () => editor.current?.focus();

  function replaceInput(next: string, userEvent: string) {
    if (editor.current) replaceDoc(editor.current, next, userEvent);
    focusInput();
  }

  async function loadFile(file: File) {
    const content = await file.text();
    if (content.includes("\0")) toast.add({ title: t.notText, type: "warning" });
    else replaceInput(content.trim(), "input.load");
  }

  function copy(what: "text" | "payload") {
    if (!good || failure) {
      toast.add({ title: t.nothing, type: "warning" });
      return Promise.resolve(false);
    }
    return copyText(good[what], { copied: t.copied, blocked: t.copyBlocked });
  }

  const clear = () => replaceInput("", "input.clear");

  useIncoming(active, {
    onFiles: ([file]) => {
      if (file) void loadFile(file);
    },
    onText: (pasted) => replaceInput(pasted, "input.paste"),
  });

  useToolCommands("jwt", () => {
    const command = (
      id: string,
      key: keyof JwtStrings,
      icon: Command["icon"],
      run: () => void,
    ): Command => ({
      group: "actions",
      id,
      label: t[key],
      keywords: [jwtStrings.en[key], jwtStrings.tr[key]],
      icon,
      run,
    });
    return [
      command("copy", "copy", CopyIcon, () => copy("text")),
      command("copy-payload", "copyPayload", CopyIcon, () => copy("payload")),
      command("clear", "clear", EraserIcon, clear),
      command("sample", "sample", FileTextIcon, () => replaceInput(sampleToken(), "input.load")),
      command("open", "openFile", FolderOpenIcon, () => filePicker.current?.click()),
    ];
  });

  const [tone, BadgeIcon] = status ? BADGES[status] : BADGES.noExpiry;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Toolbar>
        <div className="ml-auto flex items-center gap-2">
          <CopyButton variant="outline" onCopy={() => copy("text")} disabled={!good || !!failure}>
            {t.copy}
          </CopyButton>
          <Button variant="ghost" onClick={clear}>
            {t.clear}
          </Button>
        </div>
      </Toolbar>

      <TwoPane
        splitKey="jwt.split"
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
                  setNow(Date.now());
                }}
              />
              {!text && (
                <EmptyState title={t.paste} hint={t.hint}>
                  <Button variant="link" onClick={() => replaceInput(sampleToken(), "input.load")}>
                    {t.sample}
                  </Button>
                </EmptyState>
              )}
              {cardOpen && failure && (
                <ErrorCard title={t.cannotRead}>
                  <p>{t[failure]}</p>
                </ErrorCard>
              )}
            </div>
          </Pane>
        }
        output={
          <Pane title={t.output} data-pane="output">
            <div className={`flex min-h-0 flex-1 flex-col ${failure ? "opacity-50" : ""}`}>
              <div className="min-h-0 flex-1">
                {good && (
                  <OutputEditor value={good.text} language="json" wrap={false} label={t.output} />
                )}
              </div>
              {good && good.times.length > 0 && (
                <dl aria-label={t.times} className="shrink-0 border-t py-1 type-small">
                  {good.times.map(({ claim, at }) => (
                    <div key={claim} className="flex min-h-7 items-center gap-3 px-3">
                      <dt className="w-36 shrink-0 text-ink-muted">{t[claim]}</dt>
                      <dd className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-3 tabular-nums">
                        <span>{dates.format(at)}</span>
                        <span className="text-ink-muted">{relativeTime(lang, at, now)}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </Pane>
        }
      />

      <StatusBar>
        {good && status && (
          <>
            <StatusBadge tone={tone} icon={BadgeIcon}>
              {t[status]}
            </StatusBadge>
            {good.algorithm && <span>{fill(t.algorithm, { name: good.algorithm })}</span>}
            <span>{t.unverified}</span>
          </>
        )}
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
