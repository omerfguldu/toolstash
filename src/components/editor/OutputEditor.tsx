import { defaultKeymap } from "@codemirror/commands";
import { json } from "@codemirror/lang-json";
import { foldGutter, foldKeymap } from "@codemirror/language";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { drawSelection, EditorView, keymap, lineNumbers } from "@codemirror/view";
import { useEffect, useRef, useState } from "react";

import { usePreferences } from "@/app/preferences";

import { find, phrases } from "./find";
import { editorTheme } from "./theme";

interface Props {
  value: string;
  language: "json" | "ts" | "text";
  wrap: boolean;
  label: string;
}

/** A chevron that points down while open and right while folded */
function caret(open: boolean) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "cm-fold-caret");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", open ? "m6 9 6 6 6-6" : "m9 6 6 6-6 6");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.5");
  svg.append(path);
  return svg as unknown as HTMLElement;
}

export function OutputEditor({ value, language, wrap, label }: Props) {
  const { lang } = usePreferences();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const settings = useRef(new Compartment());
  // Only the TypeScript view needs this grammar, so it is fetched the first time it is shown
  const [typescript, setTypescript] = useState<Extension | null>(null);

  useEffect(() => {
    if (language !== "ts" || typescript) return;
    void import("@codemirror/lang-javascript").then(({ javascript }) =>
      setTypescript(javascript({ typescript: true })),
    );
  }, [language, typescript]);

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        extensions: [
          EditorState.readOnly.of(true),
          lineNumbers(),
          foldGutter({ markerDOM: caret }),
          drawSelection(),
          find,
          keymap.of([...defaultKeymap, ...foldKeymap]),
          editorTheme,
          settings.current.of([]),
        ],
      }),
    });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
  }, []);

  useEffect(() => {
    view.current?.dispatch({
      effects: settings.current.reconfigure([
        language === "ts" ? (typescript ?? []) : language === "json" ? json() : [],
        wrap ? EditorView.lineWrapping : [],
        EditorView.contentAttributes.of({ "aria-label": label }),
        phrases(lang),
      ]),
    });
  }, [language, wrap, label, typescript, lang]);

  useEffect(() => {
    const editor = view.current;
    if (!editor || editor.state.doc.toString() === value) return;
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
  }, [value]);

  return <div ref={host} className="h-full min-h-0" />;
}
