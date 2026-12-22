import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { tags } from "@lezer/highlight";

/** One theme for both modes: every colour is a CSS variable. */
const chrome = EditorView.theme({
  "&": { height: "100%", color: "var(--ink)", backgroundColor: "transparent" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": {
    fontFamily: "var(--font-mono)",
    fontSize: "13px",
    lineHeight: "1.6",
    fontFeatureSettings: '"calt" 0',
    overflow: "auto",
    scrollbarWidth: "thin",
    scrollbarColor: "var(--hairline-strong) transparent",
  },
  ".cm-content": { padding: "12px 0", caretColor: "var(--ink)" },
  ".cm-line": { padding: "0 16px 0 8px" },
  ".cm-gutters": {
    backgroundColor: "var(--surface)",
    color: "var(--ink-muted)",
    border: "none",
    paddingLeft: "8px",
  },
  // Translucent, so the selection drawn underneath stays visible
  ".cm-activeLine": { backgroundColor: "color-mix(in srgb, var(--ink) 4%, transparent)" },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--ink)" },
  ".cm-cursor, .cm-dropCursor": { borderLeft: "1.5px solid var(--ink)" },
  "& .cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground":
    { background: "var(--selection)" },
  "&.cm-focused .cm-matchingBracket": {
    backgroundColor: "var(--accent-soft)",
    boxShadow: "0 0 0 1px var(--accent-text)",
  },
  ".cm-error-range": {
    textDecoration: "underline wavy var(--error) 1px",
    textUnderlineOffset: "3px",
  },
  ".cm-error-gutter": { width: "8px" },
  ".cm-error-dot": {
    display: "block",
    width: "6px",
    height: "6px",
    marginTop: "7px",
    borderRadius: "9999px",
    backgroundColor: "var(--error)",
  },
  ".cm-foldGutter .cm-gutterElement": { display: "flex", alignItems: "center" },
  ".cm-fold-caret": { width: "14px", height: "14px", cursor: "pointer" },
  ".cm-foldPlaceholder": {
    backgroundColor: "var(--surface-sunken)",
    border: "1px solid var(--hairline)",
    color: "var(--ink-muted)",
    borderRadius: "4px",
    padding: "0 4px",
  },
});

const highlight = HighlightStyle.define([
  { tag: tags.propertyName, color: "var(--syntax-key)" },
  { tag: tags.string, color: "var(--syntax-string)" },
  { tag: tags.number, color: "var(--syntax-number)" },
  { tag: tags.bool, color: "var(--syntax-boolean)" },
  { tag: tags.null, color: "var(--syntax-null)" },
  { tag: [tags.punctuation, tags.keyword, tags.operator], color: "var(--syntax-punctuation)" },
  { tag: tags.typeName, color: "var(--ink)" },
]);

export const editorTheme = [chrome, syntaxHighlighting(highlight)];
