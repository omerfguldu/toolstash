import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { bracketMatching } from "@codemirror/language";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { useEffect, useRef, type RefObject } from "react";

import { usePreferences } from "@/app/preferences";

import { errorMark, setErrorRange } from "./errorMark";
import { find, phrases } from "./find";
import { editorTheme } from "./theme";

interface Props {
  viewRef: RefObject<EditorView | null>;
  label: string;
  wrap: boolean;
  error?: { from: number; to: number } | null;
  /** Grammar of the content, fixed for the life of the editor */
  language?: Extension;
  /** immediate is true for a paste, a drop or a loaded file, false while typing */
  onChange: (text: string, immediate: boolean) => void;
}

export function InputEditor({ viewRef, label, wrap, error, language, onChange }: Props) {
  const { lang } = usePreferences();
  const host = useRef<HTMLDivElement>(null);
  const words = useRef(new Compartment());
  const wrapping = useRef(new Compartment());
  const attributes = useRef(new Compartment());
  const grammar = useRef(language);
  const changed = useRef(onChange);
  useEffect(() => {
    changed.current = onChange;
  });

  useEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        extensions: [
          errorMark,
          lineNumbers(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          history(),
          drawSelection(),
          bracketMatching(),
          // Before the default keys, so a language can take Backspace for its bracket pairs
          grammar.current ?? [],
          find,
          words.current.of([]),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          editorTheme,
          wrapping.current.of([]),
          attributes.current.of([]),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged) return;
            const typing = update.transactions.some(
              (tr) => tr.isUserEvent("input.type") || tr.isUserEvent("delete"),
            );
            changed.current(update.state.doc.toString(), !typing);
          }),
        ],
      }),
    });
    viewRef.current = view;
    view.focus();
    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [viewRef]);

  useEffect(() => {
    viewRef.current?.dispatch({ effects: words.current.reconfigure(phrases(lang)) });
  }, [viewRef, lang]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: [
        wrapping.current.reconfigure(wrap ? EditorView.lineWrapping : []),
        attributes.current.reconfigure(
          EditorView.contentAttributes.of({ "aria-label": label, spellcheck: "false" }),
        ),
      ],
    });
  }, [viewRef, wrap, label]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const length = view.state.doc.length;
    view.dispatch({
      effects: setErrorRange.of(
        error ? { from: Math.min(error.from, length), to: Math.min(error.to, length) } : null,
      ),
    });
  }, [viewRef, error]);

  return <div ref={host} className="h-full min-h-0" />;
}

/** Replaces the whole document as one edit, so undo brings the old text back */
export function replaceDoc(view: EditorView, next: string, userEvent: string, anchor = 0) {
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: next },
    selection: { anchor: Math.min(anchor, next.replace(/\r\n?/g, "\n").length) },
    userEvent,
    scrollIntoView: true,
  });
}
