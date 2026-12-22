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
  ".cm-panels": { backgroundColor: "var(--surface)", color: "var(--ink)" },
  ".cm-panels-top": { borderBottom: "1px solid var(--hairline)" },
  // Three rows: find, replace, options. The pseudo elements break the lines.
  ".cm-panel.cm-search": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: "6px",
    padding: "8px 40px 8px 8px",
    fontFamily: "var(--font-sans)",
    fontSize: "13px",
  },
  ".cm-panel.cm-search::before, .cm-panel.cm-search::after": {
    content: '""',
    flexBasis: "100%",
    height: "6px",
    order: 1,
  },
  ".cm-panel.cm-search::after": { order: 3 },
  ".cm-search [name=replace], .cm-search [name=replaceAll]": { order: 2 },
  ".cm-search label": { order: 4 },
  ".cm-panel.cm-search br": { display: "none" },
  ".cm-panel.cm-search > *": { margin: "0" },
  ".cm-search input.cm-textfield": {
    width: "220px",
    height: "28px",
    padding: "0 8px",
    border: "1px solid var(--hairline-strong)",
    borderRadius: "6px",
    backgroundColor: "var(--surface)",
    color: "var(--ink)",
    fontFamily: "var(--font-mono)",
    fontSize: "13px",
  },
  ".cm-search button.cm-button": {
    height: "28px",
    padding: "0 10px",
    border: "1px solid var(--hairline)",
    borderRadius: "6px",
    backgroundImage: "none",
    backgroundColor: "var(--surface)",
    color: "var(--ink)",
    fontSize: "13px",
  },
  ".cm-panel.cm-search label": {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    fontSize: "12px",
    color: "var(--ink-secondary)",
  },
  ".cm-search input[type=checkbox]": { accentColor: "var(--brand)" },
  ".cm-panel.cm-search button[name=close]": {
    position: "absolute",
    top: "8px",
    right: "8px",
    width: "28px",
    height: "28px",
    fontSize: "18px",
    color: "var(--ink-muted)",
  },
  "@media (max-width: 767px)": {
    // Forty pixel controls would cover the whole pane, so the panel scrolls instead
    ".cm-panel.cm-search": {
      paddingRight: "52px",
      rowGap: "4px",
      maxHeight: "168px",
      overflowY: "auto",
    },
    ".cm-search input.cm-textfield": { height: "40px", maxWidth: "100%" },
    ".cm-search button.cm-button": { height: "40px", minWidth: "40px" },
    ".cm-panel.cm-search label": { minHeight: "40px", minWidth: "40px" },
    ".cm-panel.cm-search button[name=close]": { width: "40px", height: "40px" },
  },
  ".cm-searchMatch": {
    backgroundColor: "var(--warning-soft)",
    outline: "1px solid var(--hairline-strong)",
  },
  ".cm-searchMatch.cm-searchMatch-selected": {
    backgroundColor: "var(--accent-soft)",
    outline: "1px solid var(--accent-text)",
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
