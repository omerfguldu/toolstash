import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { json } from "@codemirror/lang-json";
import { bracketMatching } from "@codemirror/language";
import { Compartment, EditorState } from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { useEffect, useRef, type RefObject } from "react";

import { errorMark, setErrorRange } from "./errorMark";
import { editorTheme } from "./theme";

interface Props {
  viewRef: RefObject<EditorView | null>;
  label: string;
  wrap: boolean;
  error: { from: number; to: number } | null;
  /** immediate is true for a paste, a drop or a loaded file, false while typing */
  onChange: (text: string, immediate: boolean) => void;
  onFile: (file: File) => void;
}

export function InputEditor({ viewRef, label, wrap, error, onChange, onFile }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const wrapping = useRef(new Compartment());
  const attributes = useRef(new Compartment());
  const handlers = useRef({ onChange, onFile });
  useEffect(() => {
    handlers.current = { onChange, onFile };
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
          keymap.of([...defaultKeymap, ...historyKeymap]),
          json(),
          editorTheme,
          wrapping.current.of([]),
          attributes.current.of([]),
          EditorView.domEventHandlers({
            // A dropped file replaces the input instead of being inserted where it lands
            drop: (event) => {
              const file = event.dataTransfer?.files[0];
              if (!file) return false;
              event.preventDefault();
              handlers.current.onFile(file);
              return true;
            },
          }),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged) return;
            const typing = update.transactions.some(
              (tr) => tr.isUserEvent("input.type") || tr.isUserEvent("delete"),
            );
            handlers.current.onChange(update.state.doc.toString(), !typing);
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
        error && { from: Math.min(error.from, length), to: Math.min(error.to, length) },
      ),
    });
  }, [viewRef, error]);

  return <div ref={host} className="h-full min-h-0" />;
}
