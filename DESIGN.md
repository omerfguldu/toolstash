---
version: alpha
name: Toolstash-design-system
description: A calm, precise instrument for developers. Cool neutral surfaces separated by hairlines, one indigo accent used only where the user acts, Geist type with tabular numerals, and a CodeMirror editor that is the visual centre of every screen. Light and dark are equal citizens. The sidebar rests on the canvas and the tool sits beside it on one raised panel. Translucent material appears only on the command palette. Motion is part of the design: state changes travel instead of snapping, in short Apple-like movements, while text being typed or read stays still.

colors:
  # Light theme (default role names). Dark theme tokens carry the `dark-` prefix and mirror the same roles.
  canvas: "#f7f7f8"
  surface: "#ffffff"
  surface-sunken: "#f0f0f2"
  surface-active-line: "#f4f4f6"
  hairline: "#e4e4e8"
  hairline-strong: "#d2d2d8"
  ink: "#17171a"
  ink-secondary: "#55555e"
  ink-muted: "#6b6b76"
  ink-faint: "#9a9aa4"
  primary: "#5a5bd8"
  primary-hover: "#4b4cc4"
  primary-press: "#3e3fa8"
  on-primary: "#ffffff"
  accent-text: "#4b4cc4"
  accent-soft: "#ececfc"
  success: "#197a42"
  success-soft: "#e6f5ec"
  warning: "#9c5208"
  warning-soft: "#fbf0e0"
  error: "#c4283f"
  error-soft: "#fdecef"
  selection: "#5a5bd829"
  syntax-key: "#4a4fb8"
  syntax-string: "#0f7a5a"
  syntax-number: "#9c5208"
  syntax-boolean: "#a3318f"
  syntax-null: "#6b6b76"
  syntax-punctuation: "#6b6b76"

  dark-canvas: "#0b0b0d"
  dark-surface: "#111114"
  dark-surface-raised: "#17171b"
  dark-surface-sunken: "#08080a"
  dark-surface-active-line: "#15151a"
  dark-hairline: "#24242a"
  dark-hairline-strong: "#33333b"
  dark-ink: "#ededf0"
  dark-ink-secondary: "#a6a6b0"
  dark-ink-muted: "#85858f"
  dark-ink-faint: "#5f5f6b"
  dark-primary: "#5a5bd8"
  dark-primary-hover: "#6465de"
  dark-primary-press: "#4b4cc4"
  dark-on-primary: "#ffffff"
  dark-accent-text: "#9a9bf8"
  dark-accent-soft: "#1b1b34"
  dark-success: "#4cc38a"
  dark-success-soft: "#10261b"
  dark-warning: "#e0a050"
  dark-warning-soft: "#2a2010"
  dark-error: "#f2738a"
  dark-error-soft: "#2c1218"
  dark-selection: "#8d8ef633"
  dark-syntax-key: "#9a9bf8"
  dark-syntax-string: "#5fd3a6"
  dark-syntax-number: "#e8a96a"
  dark-syntax-boolean: "#e08ad0"
  dark-syntax-null: "#85858f"
  dark-syntax-punctuation: "#85858f"

typography:
  display:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.02em
  title:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.01em
  heading:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: -0.006em
  body:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  body-strong:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0
  small:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0
  caption:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 0.005em
    fontFeature: tnum
  palette-input:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: -0.006em
  code:
    fontFamily: "Geist Mono Variable, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0
    fontFeature: calt 0

rounded:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 12px
  xl: 16px
  pill: 9999px

spacing:
  px: 1px
  xxs: 2px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  xxl: 32px
  huge: 48px

sizes:
  control-sm: 28px
  control-md: 32px
  control-lg: 36px
  brand-row: 48px
  mobile-bar: 52px
  mark: 24px
  panel-gap: 8px
  settings-width: 240px
  toolbar: 48px
  status-bar: 28px
  sidebar: 220px
  content-max: 720px
  pane-min: 320px
  palette-width: 640px
  palette-row: 40px
  compare-gutter: 28px
  compare-inputs: 240px
  merge-list: 56%
  merge-path: 184px

motion:
  ease-out: "cubic-bezier(0.23, 1, 0.32, 1)"
  ease-in-out: "cubic-bezier(0.77, 0, 0.175, 1)"
  duration-fast: 120ms
  duration-base: 160ms
  duration-slow: 220ms
  duration-panel: 260ms
  ease-drawer: "cubic-bezier(0.32, 0.72, 0, 1)"
  press-scale: 0.97
  enter-rise: 6px
  enter-stagger: 40ms

components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.sm}"
    height: "{sizes.control-md}"
    padding: 0 12px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
  button-primary-pressed:
    backgroundColor: "{colors.primary-press}"
    textColor: "{colors.on-primary}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.sm}"
    height: "{sizes.control-md}"
    padding: 0 12px
  button-secondary-hover:
    backgroundColor: "{colors.surface-sunken}"
    textColor: "{colors.ink}"
  button-secondary-pressed:
    backgroundColor: "{colors.hairline}"
    textColor: "{colors.ink}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.sm}"
    height: "{sizes.control-md}"
    padding: 0 10px
  button-ghost-hover:
    backgroundColor: "{colors.surface-sunken}"
    textColor: "{colors.ink}"
  button-ghost-pressed:
    backgroundColor: "{colors.hairline}"
    textColor: "{colors.ink}"
  icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.sm}"
    height: "{sizes.control-sm}"
    width: "{sizes.control-sm}"
  segmented-control:
    backgroundColor: "{colors.surface-sunken}"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.md}"
    height: "{sizes.control-md}"
    padding: 2px
  segmented-control-selected:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
  text-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    height: "{sizes.control-md}"
    padding: 0 10px
  pane:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: 0
  pane-header:
    textColor: "{colors.ink-muted}"
    typography: "{typography.small}"
    height: "{sizes.control-lg}"
    padding: 0 12px
  editor:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    padding: 12px 0
  error-card:
    backgroundColor: "{colors.error-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.small}"
    rounded: "{rounded.md}"
    padding: 12px
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
  mark:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    rounded: "{rounded.sm}"
    height: "{sizes.mark}"
    width: "{sizes.mark}"
  sidebar-search:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.small}"
    rounded: "{rounded.sm}"
    height: "{sizes.control-md}"
    padding: 0 8px
  settings-popover:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.small}"
    rounded: "{rounded.lg}"
    width: "{sizes.settings-width}"
    padding: 12px
  status-bar:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.caption}"
    height: "{sizes.status-bar}"
    padding: 0 12px
  toast:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.small}"
    rounded: "{rounded.lg}"
    padding: 12px 14px
  sidebar:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.body}"
    width: "{sizes.sidebar}"
    padding: 8px
  sidebar-item:
    textColor: "{colors.ink-secondary}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "{sizes.control-md}"
    padding: 0 8px
  sidebar-item-active:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-text}"
  choice-cell:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.code}"
    rounded: "{rounded.sm}"
    height: "{sizes.control-md}"
    padding: 0 8px
  choice-cell-selected:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.ink}"
  drop-zone:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: 48px 24px
  command-palette:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    width: "{sizes.palette-width}"
  command-item:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "{sizes.palette-row}"
    padding: 0 12px
  command-item-active:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-text}"
  kbd:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.caption}"
    rounded: "{rounded.xs}"
    padding: 1px 5px
  badge-valid:
    backgroundColor: "{colors.success-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: 2px 8px
---

## Overview

Toolstash is a personal developer toolkit. The first tool is the JSON suite: paste on the left, formatted result on the right, nothing else in the way. The design should feel like a well-made instrument: quiet, exact, and fast. It borrows the restraint of Apple's interface craft and the typographic care of Stripe's documentation, without copying either.

**One memorable thing.** The live two-pane editor is the product. Everything around it stays calm so that the code, the cursor and the error marker carry the colour and the attention. Do not add decorative gradients, illustrations or glow.

**Motion matters.** The owner counts smooth, Apple-like motion as part of the quality of this app, not as decoration added at the end. Nothing should happen all at once: what opens, closes, appears or changes selection shows where it came from. Every new screen and component is designed and built with its motion (see Motion), and a change that snaps into place is unfinished.

**Character:** calm, precise, quick. Hairlines over shadows. Colour is information (accent = "you can act here", red = "this is broken", green = "this is valid"). Light and dark themes are designed together; neither is an inversion of the other.

**Language:** the interface is bilingual, English and Turkish, switchable at any time. Both use sentence case and short verbs ("Format / Biçimlendir", "Minify / Sıkıştır", "Copy / Kopyala", "Clear / Temizle", "Repair / Onar"). No exclamation marks, no emoji, no all-caps labels. Every screen must work in both languages: no hardcoded strings, and layouts must tolerate Turkish being roughly 20-30% longer than English. See Language below for the string table.

**How agents use this file.** This is the single source of truth for visual decisions. Component names and token names here are the vocabulary for design prompts, the shadcn theme and code. If a screen needs something this file does not define, add it here first, then use it. Never invent a one-off colour, radius, shadow or duration.

## Colors

Roles, not palettes. Every colour has a job; if you cannot name the job, do not use the colour.

### Surfaces (light / dark)
- **Canvas** (`{colors.canvas}` / `{colors.dark-canvas}`): the app floor. The sidebar, the phone top bar and the gap around the panel.
- **Surface** (`{colors.surface}` / `{colors.dark-surface}`): the panel with everything on it (toolbar, panes, editors, status bar), popovers, palette.
- **Surface raised** (dark only, `{colors.dark-surface-raised}`): menus and palette on dark, one step above panes. In light, raised surfaces are white plus shadow instead.
- **Surface sunken** (`{colors.surface-sunken}` / `{colors.dark-surface-sunken}`): segmented-control track, inline code chips, hover fill of quiet buttons in light.
- **Active line** (`{colors.surface-active-line}`): current editor line only.
- **Hairline** (`{colors.hairline}` / `{colors.dark-hairline}`): the default 1px border. **Hairline strong** for inputs and focused-adjacent edges.

### Text
- **Ink**: primary text and editor content. Never pure black or pure white.
- **Ink secondary**: labels, toolbar icons, inactive controls.
- **Ink muted**: pane headers, status bar, placeholders. Must still meet 4.5:1 on its surface.
- **Ink faint**: disabled states and pure decoration. Never for text the user must read.

### Accent
- **Primary** (`#5a5bd8`): the only accent. Fill for the one primary action in a view and for the selected state of segmented controls' focus ring. The same fill is used in both themes with white text.
- **Accent text** (`{colors.accent-text}` / `{colors.dark-accent-text}`): links, active palette row text, focus-visible ring colour. Use this, not the fill, for coloured text.
- **Accent soft**: background of the active palette row and selected items.
- The accent never appears as body text, never on more than one filled button per view, and never as decoration.

### Semantic
- **Success** (valid JSON badge), **Warning** (large input, repaired with changes), **Error** (parse error). Each has a soft background for cards and badges. Semantic colour is only used for state, never for branding.

### Syntax (JSON)
Keys, strings, numbers, booleans and null each get one colour; punctuation uses the muted ink, because braces and commas must be readable. Keys are the most prominent (accent family), strings green, numbers amber, booleans magenta, null muted. Syntax colours must stay legible on `{colors.surface}` and on the active line.

## Typography

**Families:** Geist (UI) and Geist Mono (editor only), loaded as variable fonts from Fontsource. Fallback is the system UI font. Geist is open-licensed (OFL).

**Rules**
- Mono is for editor content and nothing else. Status text, labels and numbers use Geist with tabular figures (`tnum`) so sizes and counts align without a mono face.
- Tracking is size-specific: display and title tighten (`-0.02em` / `-0.01em`), body is `0`, caption opens by `0.005em`. Never one letter-spacing for all sizes.
- Hierarchy comes from weight, size and colour together (400 / 500 / 600). No weight above 600, no italics in the UI.
- Sentence case everywhere. No all-caps labels, no tracked-out eyebrows, no decorative numbering.
- Editor: 13px / 1.6 (20.8px) Geist Mono, ligatures off (`calt 0`) so JSON punctuation never merges.
- Line length of prose (empty state, tooltips, error text) stays under 60 characters.

| Token | Size | Weight | Use |
|---|---|---|---|
| `display` | 28 | 600 | Empty-state headline only |
| `title` | 18 | 600 | Dialog and page titles |
| `heading` | 15 | 600 | Section heads in palette and settings |
| `body` / `body-strong` | 14 | 400 / 500 | Default UI, buttons |
| `small` | 13 | 400 | Pane headers, error text, toasts |
| `caption` | 12 | 400 (`tnum`) | Status bar, kbd hints |
| `palette-input` | 16 | 400 | Command palette field |
| `code` | 13 | 400 | Editor |

## Layout

Single screen, no scrolling page. The app shell fills the viewport.

```
┌ sidebar 220 ──┬───────────────── canvas, 8px around ─────────────────┐
│ mark · name ▯ │ ┌ panel ───────────────────────────────────────────┐ │
│ search  Ctrl K│ │ tool name │ controls                    actions  │ │
│  Pinned       │ │──────────────────────────────────────────────────│ │
│  category     │ │ tool area (a screen template)                    │ │
│    tool       │ │──────────────────────────────────────────────────│ │
│ ───────────── │ │ status bar                                       │ │
│ Settings      │ └──────────────────────────────────────────────────┘ │
└───────────────┴──────────────────────────────────────────────────────┘
```

- **Grid:** 4px base. There is no app header. The panel keeps `{sizes.panel-gap}` of canvas above, below and to its right, and to its left when the sidebar is closed. Inside the panel, parts are separated by hairlines, not by gaps.
- **Split:** 50/50 by default, user-resizable, persisted. Divider is 1px visible, 8px hit area, `col-resize` cursor. Minimum pane width `{sizes.pane-min}`.
- **Toolbar** (at the top of the panel, hairline below): the tool name (`heading`) and a short vertical hairline, then left-aligned primary controls (segmented Biçimlendir / Sıkıştır, indent select) and right-aligned secondary (Kopyala, Temizle). No more than five controls. When a crowded toolbar (the image converter) has less than 900px and the sidebar is open, the name is left to the sidebar.
- **Sidebar:** see App shell and navigation below.
- **Density:** compact product density. Controls are 28 / 32 / 36px; 32 is the default.
- **Empty state:** centred in the input pane only: one `display` line, one `small` hint, two ghost links (örnek yükle, dosya bırak). The output pane stays empty and quiet.

### App shell and navigation

Toolstash grows one tool at a time and can hold any kind of tool, so navigation must scale.

- **Sidebar** (`{sizes.sidebar}`, on `canvas`, no border of its own): from top to bottom the brand row, the search button, the tool list and Settings. Only the list scrolls.
- **Brand row** (`{sizes.brand-row}`, 8px from the top): the mark, "Toolstash" in `heading`, and on the right the button that closes the sidebar. The mark is a `{sizes.mark}` square in `ink` holding a T built from three blocks in `surface`. The tab icon (`public/favicon.svg`) is the same mark, its colours following the browser's theme.
- **Search button:** looks like a field (`surface`, hairline, control shadow), reads "Search commands / Komut ara" with a `kbd` hint, and opens the command palette.
- **Tool list:** tools grouped by category. A category gets its quiet `small` sentence-case label (`ink-muted`) once it holds two tools; until then lone tools share one unlabelled block, set off by a hairline when it follows a labelled group. A "Pinned / Sabitlenenler" group sits on top and is hidden when nothing is pinned. Items are 32px with a 16px icon; the active item uses `accent-soft` and `accent-text`.
- **Settings** (hairline above): one ghost button, "Settings / Ayarlar". It opens a popover above itself (`{sizes.settings-width}`, level 2, `lg` radius) with two captioned segmented controls: language (EN, TR) and theme (Light, Dark, System). Later preferences go here too.
- **Pinning:** hovering or keyboard-focusing an item shows a small pin button; the palette has "Pin this tool / Unpin this tool". On touch screens, where there is no hover, the pin button is always shown in the sidebar overlay. Pins are persisted.
- It collapses completely (no icon rail) with `⌘B` / `Ctrl+B`, the button in the brand row or the palette; the choice is persisted. While it is closed, the toolbar starts with two icon buttons, open sidebar and search, so both stay one click away. Opening and closing slides (see Motion).
- **Categories** start as: Formatters / Biçimleyiciler, Converters / Dönüştürücüler, Encoders / Kodlayıcılar, Downloaders / İndiriciler, Other / Diğer. Empty categories are not shown.
- **Command palette** lists every tool and is the fastest way to switch. It never depends on the sidebar being open.
- Each tool has its own address (`/json`, `/base64`). The app opens the last used tool; there is no home page.

### Screen templates

Every tool uses one of four templates inside the tool area. A new template is added here before it is built.

Every template lives inside the panel and starts with the toolbar, which carries the tool's name.

| Template | For | Structure | States |
|---|---|---|---|
| **A. Two-pane** | text in, text out (JSON, Base64) | toolbar, input pane, output pane, status bar | empty, valid, error, large input |
| **B. File convert** | files in, files out (image, document converters) | drop zone, then a file list with per-file format, progress and download; action bar with the primary button | empty, queued, converting, done, partial error |
| **C. Request and result** | a URL or short form in, a result out (downloaders, lookups) | centred column up to `{sizes.content-max}`: one labelled field with the primary button, result card below | idle, loading, result, error |
| **D. Compare** | two documents in, their differences out (JSON compare) | two input panes above one aligned result, status bar | empty, one side filled, identical, different, one side invalid, merging, large input |

Shared rules: at most one filled primary button per view (in B and C it is the main action, "Convert / Dönüştür" or "Get / Getir"); errors state what happened and what to do next; long work shows real progress and can be cancelled; files and pasted content stay in the browser unless the tool says, on screen, that it sends them to a server.

**Image converter** (the first File convert screen, `/image`; later converters follow it).

- **Toolbar** (a crowded one, see Layout): segmented target format (PNG, JPEG, WebP), labelled selects for quality (95, 80, 70, 60; hidden when every target is PNG) and max width (original, 2560, 1920, 1280, 640). On the right, ghost "Clear" and the one filled button "Convert". Below 768px the labelled selects wrap to their own line and controls are 40px.
- **Drop zone** (empty): fills the work area: a `display` line, a `small` line with the accepted formats and "files never leave your browser", and a "Choose files" link (`accent-text`, underlined). While files are dragged over the page an `accent-text` border appears 8px inside the panel with an `accent-soft` fill, the text turns `ink-secondary` and the line reads "Release to add". The list fills with `accent-soft` and takes the same border at its edge.
- **File list:** column headers, rows at least 64px: 48px thumbnail (`sm` radius on `surface-sunken`), name and pixel size, old size, new size, change (`warning` when the file grew), per-file format select, status, actions. When the list is narrower than 920px the rows become cards.
- **Status:** "Queued" and "Cancelled" as quiet text, "Converting" with a 4px progress bar (`ink-secondary` on `surface-sunken`, `xs` radius), "Done" as the valid badge, "Not read" or "Not converted" on `error-soft`. A failed row explains itself below in an inline error card with "Choose again".
- **Action bar** (48px, at the foot of the list): file count, converted and failed counts, total saving, overall progress while working; "Add files", then "Cancel all" while working or "Download all" otherwise. Downloads are one file at a time, not a zip.
- **Motion:** rows enter one after another, the progress bar fills smoothly, and a badge, button or error that appears in a row fades in.
- **Behaviour:** a changed setting puts finished rows back in the queue, so a shown size always matches the settings. JPEG fills transparency with white. A GIF keeps its first frame only, and the row says so.

**JSON compare** (the first Compare screen, `/diff`, category Formatters; "JSON compare / JSON karşılaştırma"). It compares structure, not text: key order, indentation and line breaks never count as a difference. The two sides are "Source / Kaynak" and "Target / Hedef", never "old" and "new": they are not always two moments of one document. What is only in the target is "added".

- **Layout:** one screen, inputs above and result below. Under the toolbar a file line (36px) names both sides and serves as the header of the result: side name, file name, size, "Valid" or "Error", "Open file" while the inputs are on screen, the "Swap sides" icon button over the centre gap, and at the right the difference count, previous and next, and the "Inputs / Girdiler" toggle.
- **Inputs:** two editors beside a `{sizes.compare-gutter}` gap. Until both sides can be read they fill the tool area. Then they fold away when a whole side arrived at once (paste into an empty side, drop, open, sample), never while someone types. Opened again they are `{sizes.compare-inputs}` high, resizable by the line under them (remembered), with the result below. An invalid side shows the error card with Repair, as in the JSON tool, and the last result stays at 50% opacity.
- **Incoming:** a paste outside a field fills the empty side, the source first; with both full it replaces the target and offers Undo. Two files dropped together fill both.
- **Empty state:** each side asks for its JSON. The two headlines stand at the same height, so both carry the same hint line (unseen on the target).
- **Comparing** starts by itself once both sides are valid, so there is no primary button. Numbers are compared exactly as written values, never through floating point; a changed type (`"5"` to `5`) is named at the end of its row.
- **Matching:** object members by key; array items by an identity field (`id`, `key`, `name`, found automatically or chosen), otherwise by similar content, otherwise by position. An item that changed place is marked as moved.
- **Aligned view** (the default): two read-only columns of formatted JSON with line numbers, scrolling as one. Matched lines share a row; where one side has nothing, its row is an empty `canvas` filler. Keys follow the order of the source, or A to Z. Above 1500 lines no line wraps.
- **Difference marks:** a row tint and a sign in the gutter, never colour alone. Added: `success-soft` and `+`. Removed: `error-soft` and `−`. Changed: `warning-soft` and `~`. Moved: `surface-sunken` and `↕`, with the index on each side in `caption`. Inside a changed string the differing characters carry the row's semantic colour at 22% alpha.
- **Text on tinted rows:** line numbers, notes, punctuation and `null` step up to `ink-secondary`, and marked characters take `ink`. Without this, contrast falls under 4.5:1.
- **Unchanged runs** keep three lines of context and fold into one row, "{n} unchanged lines / {n} değişmeyen satır", which opens on click. Once fields can be ignored, a fold that hides some says so ("{n} hidden lines, {m} ignored / {n} satır gizli, {m} yok sayılan"): an ignored difference is not "unchanged". "Only differences / Yalnız farklar" folds or shows them all. With no differences at all, the result says so and offers "Show everything".
- **Moving between differences:** previous and next buttons with a "3 / 12" count, and `Shift+F8` / `F8`. A row's "more" button (hover and focus; on touch on the first row of each difference) offers Copy path, Copy source value, Copy target value, Show in input and Ignore this field. Arrow keys move between rows, Enter opens the menu.
- **Toolbar:** segmented Aligned | List | Merge, the "Only differences" toggle and a "Rules / Kurallar" popover on the left; a Copy menu and Clear on the right. The toggle is a secondary button with a check; pressed, it takes `surface-sunken` and `hairline-strong`.
- **Rules popover** (300px, remembered): Ignore order, Keys A to Z, Match items by, Ignored fields (removable chips), Structure only (keys and types, not values: finds missing translations), Treat null as missing, and under a hairline the rules about values: Ignore case, Ignore extra spaces, Number tolerance (a 96px field; empty means exact, a comma works as the decimal point, anything that is not a number is marked and not applied). Checkboxes are 16px, `xs` radius, `primary` when ticked; empty, their border is `ink-muted`, here and in menus (`hairline-strong` is too faint to be found).
- **Value rules:** case and spaces concern strings, never keys: "extra spaces" are the ones at the ends and runs of more than one. Tolerance is an absolute difference, worked out in decimals, never in floating point. A value let through this way keeps both spellings and is not marked; with no differences left the result says that such rules are on.
- **Applying a patch:** when the target is a JSON Patch (RFC 6902) and the source is not, the result area says so and how many operations it holds, with the filled "Apply to source / Kaynağa uygula" and the link "Compare as it is / Olduğu gibi karşılaştır". Applying puts the patched document in the target, offers Undo and compares. An operation that cannot be applied is named with its number and reason, and nothing changes.
- **Ignored fields** are member names, wherever they occur, added in Rules or from a row's menu ("Ignore this field / Bu alanı yok say", and back with "Compare this field again / Bu alanı yine karşılaştır"). Where the two sides differ, both values stay in the view in `ink-muted` with the note "ignored / yok sayıldı", without tint or sign, and they fold like unchanged lines. An ignored field never identifies an array item.
- **Structure only** compares keys and kinds of value; identity fields still tell items apart. **Treat null as missing** makes a `null` member equal to an absent one; `null` against a value is still a change.
- **List view:** one row per difference (path, kind, source value, target value), filtered by kind with a segmented control that shows each count and only the kinds that occur. A path names array items by their identity field (`users[id=1].name`); values are compact JSON, cut at 200 characters, and a changed type is named after each. The path, or `Enter`, shows the difference in the aligned view; the row's "more" menu adds "Show in aligned view / Hizalı görünümde göster". Previous and next step through the filtered rows, and "Only differences" is off here. Ignored fields are named under the list, not listed. Over 500 rows each takes one line. On a phone a row is stacked: path and kind, then the two values with their side names.
- **Copy menu** (240px): Markdown report (with "Mask values"), JSON Patch (RFC 6902, with `move` for moved items, also as a download), Source sorted, Target sorted. A sorted copy orders keys A to Z, plain arrays by value and object arrays by the match field; the inputs stay as they are. A masked report names items by position, so no identity value leaks. "Mask values" is a checkbox row under the report, and ticking it keeps the menu open.
- **Narrow toolbar:** under 620px of toolbar, Copy and Clear keep only their icons; "Only differences" becomes a filter icon under 545px (400px on a phone, where the toolbar holds less). Their names stay for screen readers and as tooltips. In a narrow column a row's note drops under its line instead of squeezing the code.
- **Status bar:** when nothing differs, a `badge-valid` "No differences / Fark yok"; otherwise the counts of added, removed, changed and moved, each with its sign. A changed type is part of "changed" and is written so: "3 changed (1 by type) / 3 değişti (1 tanesi tip)". Ignored fields are counted too, so a hidden difference is never silent.
- **Phone** (below 768px): inputs and result take turns. The inputs are stacked, each with its own file line, the swap button between them and "Show result" at the foot. The result is one column with both line numbers, removed lines above added ones, and notes under their line. The status bar keeps sign and number only. When the Copy menu exists, Rules, Copy and Clear gather into one "more" menu, so the toolbar stays one row.
- **From the JSON tool:** the palette command "Send to compare / Karşılaştırmaya gönder" opens the comparison and fills the empty side; with both full it replaces the target and offers Undo.
- **Merge view** (third in the segmented control, "Merge / Birleştir"): builds one document from the two, and changes neither input. Each difference takes a side, the source until chosen otherwise. Ignored fields, and values the rules count as equal, are not choices and keep what the source has. Left, the differences (`{sizes.merge-list}`); right, the merged document. "Only differences" is off here, previous and next step through the differences, and the Copy menu leads with "Copy merged document" and "Download merged document".
- **Difference list:** a header with "{n} of {m} from target", "Take all from target / Tümünü hedeften al" and "Reset / Sıfırla" (both offer Undo); columns Path (`{sizes.merge-path}`), Source, Target. A row: sign, path in `code` (wraps, never cut), kind in `caption`, two choice cells and the "more" menu of the list view. A side that does not have the value reads "Not present / Yok"; a moved item shows its index on each side.
- **Choice cell** (32px, 40px on a phone, `sm` radius, hairline): a 16px box and the value on one line, cut with an ellipsis; a changed type is named at the end. Chosen: `accent-soft`, 1px `primary` border, ticked box, value in its syntax colour. Not chosen: value in `ink-muted`, box with an `ink-muted` border (`hairline-strong` is too faint to be found). The two cells of a row are a radio group.
- **Merged document:** a header with its size and the icon buttons Copy, Download and Expand / Collapse; read-only JSON with line numbers, in the order of the comparison. Lines taken from the target carry the difference's tint and sign, and the first of them says "from target / hedeften". Where something was taken out, one line says how many lines went. A copy or download has none of these marks and keeps every value as written.
- **Choosing** glides the document to that place and rings the line; so does moving to another row. Keyboard: arrows up and down between differences, left for the source, right for the target, `Space` switches, `Enter` opens the row menu, `⌘Z` / `Ctrl+Z` takes back the last choice.
- Choices start over when the comparison is made anew: an input or a rule changes, or the sides are swapped.
- **Narrow merge:** a list column under 500px stacks each row: path and kind, then the two cells one above the other, each with its side name. Under 640px of tool area, and on a phone, the list and the document take turns, with "See merged document / Birleştirilmiş belgeyi gör" and "Back to differences / Farklara dön" at the foot. On a phone the file line makes way for them; Aligned and List lead back to the inputs.

## Elevation & Materials

Hairlines first. Shadow is reserved for things that float.

| Level | Treatment | Use |
|---|---|---|
| 0 | Flat | Canvas, sidebar |
| 1 | 1px hairline, no shadow | Inputs, cards |
| Control | Hairline + `0 1px 2px rgba(16,16,24,0.06)` | Sidebar search, selected segment of a segmented control |
| Panel | Hairline + `0 1px 2px rgba(16,16,24,0.06), 0 4px 16px rgba(16,16,24,0.06)` | The tool panel |
| 2 | Hairline + `0 8px 24px rgba(16,16,24,0.10), 0 1px 2px rgba(16,16,24,0.06)` | Menus, popovers, toasts |
| 3 | Hairline + `0 24px 64px rgba(16,16,24,0.18)` | Command palette, dialogs |

In dark mode shadows deepen (about 2x opacity) and every floating surface gets a `1px` inner highlight at `rgba(255,255,255,0.04)`.

**Material (translucency).** Only the command palette is translucent: it is `surface` at 88% alpha in light (it sits over a scrim, and less than that reads as grey) and `dark-surface-raised` at 72% in dark. It uses `backdrop-filter: blur(16px) saturate(160%)`, plus a hairline. Never stack one translucent surface on another. When `prefers-reduced-transparency: reduce`, the surface becomes solid and the blur is dropped. When `prefers-contrast: more`, borders switch to `hairline-strong`.

Do not animate blur radius. Panes, editors and anything holding code are always opaque.

## Shapes

Radius scales with the size of the surface; one radius is never applied everywhere.

| Token | Value | Use |
|---|---|---|
| `xs` | 4 | kbd keys, small chips, editor selection |
| `sm` | 6 | buttons, inputs, icon buttons, segmented inner |
| `md` | 8 | segmented track, menu items, error card |
| `lg` | 12 | the tool panel, settings popover, toasts |
| `xl` | 16 | command palette, dialogs |
| `pill` | 9999 | status badges only |

## Components

**Button states.** Secondary, ghost and icon buttons: hover fills with `surface-sunken` (light) or `dark-surface-raised` (dark), pressed fills with `hairline`. Disabled: `ink-faint` text; filled and bordered variants also take a `surface-sunken` background and `hairline` border.

**Cursor.** Anything that acts on click shows the hand pointer: buttons, toggles, selects, menu and palette rows, disclosure summaries. Disabled controls keep the arrow, text fields the I-beam, the split divider `col-resize`.

**Incoming content.** A paste outside any field, and a file dropped anywhere on a tool (sidebar and status bar included), go to that tool. A drop never makes the browser open the file.

**Keyboard hints.** `kbd` keys sit on `surface` with a hairline. The modifier follows the platform: `⌘` on macOS, `Ctrl` on Windows and Linux.

**Keyboard shortcuts** are registered on `window`, so they work wherever focus is, including on `body`.

**Status badge.** Text in `ink` on `success-soft`; only the check icon is `success`.

**Primary action rule.** At most one `button-primary` per view. In the JSON tool the toolbar has none by default: Biçimlendir / Sıkıştır is a segmented control, and Kopyala is `button-secondary`. In the JSON tool the only filled accent button is **Onar**, because it is the one thing that needs a decision.

**Segmented control** (Biçimlendir | Sıkıştır): sunken track, selected segment is a raised `surface` chip with hairline that slides to the new choice (see Motion).

**Panes.** A pane is a part of the panel, without border or radius of its own; a hairline divides two panes. Header (36px, hairline below) shows a sentence-case label ("Girdi", "Çıktı") in `ink-muted`, with the view switcher on the output side ("Metin" / "Ağaç" / "Tablo" / "TypeScript" as a quiet menu). Pane body is the editor. While focus is in a pane, its label turns `ink`.

**Error card** (inside input pane, anchored bottom): `error-soft` background, 1px `hairline` border, `md` radius. Content: one line "Satır 3, sütun 29" in `body-strong`, one line of plain-language cause in `small`, and the filled **Onar** button on the right. The editor shows a wavy error underline at the exact position and a marker in the gutter. While an error is shown the output pane keeps the last valid output at 50% opacity.

**Error card timing.** While the user is typing, the card appears after about 600ms without a change, so it does not flash mid-word; after a paste or a file load it appears at once. The underline and the status bar follow the parse result immediately.

**When repair is not possible.** Onar stays disabled and the card adds one `ink-muted` line: "This cannot be repaired automatically" / "Bu otomatik olarak onarılamıyor". Never leave a disabled button unexplained.

**Repair.** Onar runs the repair, replaces the input, and shows a toast "Onarıldı" with a ghost **Geri al** action. Cmd/Ctrl+Z also undoes. Repair never happens silently.

**Status bar** (28px, at the foot of the panel, hairline above): left, a `badge-valid` ("Geçerli JSON") or error summary; then size before and after, key count and depth as plain `caption` items separated by space (no dots, no arrows). Right: encoding. Numbers use tabular figures. Below 640px depth, encoding and the large-input note are hidden so the bar stays on one line.

**Command palette** (`⌘K` on macOS, `Ctrl+K` elsewhere): in dark it sits on `dark-surface-raised` so it separates from the panes. 640px wide, `xl` radius, level 3, translucent material, 14vh from the top. Search field on top (`palette-input`), results grouped with a quiet `small` group label: Görünüm, Dönüştür, Eylemler, Araçlar, Tema. Rows are 40px; the active row uses `accent-soft` background and `accent-text`. Each row may end with a `kbd` hint. Fades in and out (see Motion). Below 768px the keyboard-hint footer and the "Enter" badge on the active row are hidden.

**Toast:** bottom-centre, level 2, `lg` radius, one line plus optional ghost action. Auto-dismiss 4s, pause on hover.

**Tree and table views** (secondary, from the palette): same pane chrome, same type tokens. Tree rows are 28px with a 20px indent step and a caret that turns a quarter as the row opens. An array of objects shows one column per key; a single object shows a two-column key / value table; table headers are `small` in `ink-muted`, sticky, with hairline row separators and tabular figures. No zebra striping.

**TypeScript view** (fourth option in the output view menu): read-only code with line numbers and the editor's syntax colours. `export interface`, root `Root`, nested interfaces named from the key in PascalCase, array items in the singular. A key missing from some items is optional, mixed values are a union, `null` stays `null`, an empty array is `unknown[]`, keys that are not identifiers are quoted. Indentation follows the indent select; choosing Biçimlendir or Sıkıştır returns to Metin. Download saves `toolstash.ts`.

**JSONPath query bar** (from the palette): a slim bar under the output pane header with a mono input (placeholder `$.languages[0]`), a quiet match count and a close button. The input has no focus ring (a heavy ring overwhelms so slim a bar): like the palette search, the caret shows focus and the bar's bottom hairline turns `hairline-strong`. The output follows as the user types, every view shows the result, and Copy and Download use it. Supported: `$`, `.key`, `['key']`, `[n]`, `[-1]`, `[start:end]`, `[*]`, `.*`, `..key`. An invalid path says so in the bar and keeps the last good result; no matches shows "Eşleşme yok" in the pane. `Esc` or close restores the full output and returns focus to the input. It appears and disappears instantly.

**JWT tool** (template A, category Encoders). The input pane ("Token") wraps; a leading `Bearer ` and surrounding quotes are ignored. The output pane ("Decoded") shows one read-only JSON document `{ "header", "payload" }` with numbers exactly as written. Below it, inside the same pane, a "Times" list appears when the payload has `iat`, `nbf` or `exp`: claim name, local date and time, relative time ("3 days ago"), one 28px row each, in Geist with tabular figures. Toolbar: Copy (secondary) and Clear on the right. Status bar: a status badge (Expired on `error-soft`, Not yet valid on `warning-soft`, Active on `success-soft`, No expiry on `surface-sunken`), the algorithm, and always "Signature not verified". An unreadable token shows the error card without an action.

**Base64 / URL tool** (template A, category Encoders). Toolbar: segmented Base64 | URL, segmented Encode | Decode, then Swap (ghost: the output becomes the input and the direction flips), Copy, Clear. Both panes wrap. Decoding accepts the standard and URL-safe alphabets, missing padding and line breaks. Two options live in the palette only: "URL-safe Base64" and "Keep URL structure"; while one is on, its name shows in the output pane header. Text is UTF-8; a result that is not text is an error, not garbled output. An invalid input shows the error card without an action and underlines the position when it is known.

**SVG to Base64 tool** (template A, category Encoders). The input pane ("SVG") wraps. The output pane shows a preview on top (160px, `md` radius, hairline, a checkerboard of the light `surface` and `surface-sunken` in both themes, so dark icons stay visible) drawn from the Data URI itself, so it shows exactly what the output draws. A segmented Base64 | URL encoded on the left of the toolbar (also two palette commands, remembered) chooses how "CSS url()" and "Data URI" are written; the raw "Base64" block stays as it is. Under it three blocks: "CSS url()", "Data URI", "Base64", each with its size, a secondary Copy button and at most three lines of `code` text on `surface-sunken`. When the input had to be changed to work as an image (a sprite turned into one icon, a missing `xmlns` added), one `small` line in `ink-muted` above the preview says so. Toolbar: Open file (secondary) and Clear on the right. Status bar: SVG size and Data URI size. An input the browser cannot draw shows the error card without an action.

**Find in editors.** `⌘F` / `Ctrl+F` opens a find bar at the top of the focused pane: field, next, previous, all, match case, regexp, whole word, and replace in editable panes. 28px controls with hairlines; matches are marked on `warning-soft`, the current one on `accent-soft` with an `accent-text` ring.

**Editing JSON.** The left side is the document, the right side shows it. The JSON input completes brackets and quotes. A quiet "Format input" button in the input pane header (`Shift+Alt+F`) rewrites the input with the current indent and key order. In the tree view, a click on a value edits it in place and a click on a key renames it (24px mono field; `Enter` or leaving commits, `Esc` cancels). What reads as JSON keeps that type, anything else becomes a string. A "more" button on each row (on hover and keyboard focus, always on touch) opens: Edit value, Rename key, Add inside, Duplicate, Mask value, Mask every “key”, Copy value, Copy path, Delete, Delete every “key”. Deleting and masking confirm with a toast and Undo; `⌘Z` / `Ctrl+Z` undoes any change. An edit rewrites the input formatted. The tree is read-only while a query is active (the pane header says so) or while the input is broken.

**Masking** replaces strings with `"***"` and numbers with `0`; booleans, `null` and keys stay. "Mask sensitive values" (palette) picks values by name (password, token, secret, key, email, phone, card) and by shape (JWT, email address). It is a guess, so the toast says how many were changed.

**Icons:** one line-icon set (Lucide), 16px in controls and 14px in dense rows, 1.5px stroke, `currentColor`.

## Language

English and Turkish ship together. The default follows the browser language (Turkish if it starts with `tr`, otherwise English) and the choice is persisted. The switcher is a two-segment control in Settings ("EN" / "TR", `caption` type, the one place a short uppercase code is allowed because it is an abbreviation, not a label) and is also a palette group (Dil / Language). Switching is instant and keeps the editor content and cursor.

Rules: all strings come from one dictionary keyed by role; numbers and sizes are locale-formatted (`1.2 KB` vs `1,2 KB`); error text from the parser is shown in the active language with the original engine message available in a quiet "details" disclosure; controls size to their content within min-widths so Turkish labels never truncate; design prompts must show the requested language and may be asked to show both.

| Role | English | Türkçe |
|---|---|---|
| Format / Minify | Format / Minify | Biçimlendir / Sıkıştır |
| Copy / Clear | Copy / Clear | Kopyala / Temizle |
| Repair / Undo | Repair / Undo | Onar / Geri al |
| Pane labels | Input / Output | Girdi / Çıktı |
| Views | Text / Tree / Table / TypeScript | Metin / Ağaç / Tablo / TypeScript |
| Valid badge | Valid JSON | Geçerli JSON |
| Error location | Line 3, column 29 | Satır 3, sütun 29 |
| Error cause (example) | Unexpected comma before the closing bracket | Kapanış parantezinden önce fazladan virgül var |
| Repair toast | Repaired | Onarıldı |
| Empty headline | Paste JSON here | JSON'u buraya yapıştır |
| Empty links | Load a sample, Drop a file | Örnek yükle, Dosya bırak |
| Palette placeholder | Search commands | Komut ara |
| Palette groups | View, Transform, Actions, Tools, Theme, Language | Görünüm, Dönüştür, Eylemler, Araçlar, Tema, Dil |
| Palette commands | Generate TypeScript types, Sort keys A to Z, Query with JSONPath, Open file, Download | TypeScript tipleri üret, Anahtarları A'dan Z'ye sırala, JSONPath ile sorgula, Dosya aç, İndir |
| Status items | Size 1.2 KB, Minified 0.8 KB, 124 keys, Depth 5 | Boyut 1,2 KB, Sıkışık 0,8 KB, 124 anahtar, Derinlik 5 |
| Theme | Light, Dark, System | Açık, Koyu, Sistem |
| Settings | Settings, Language, Theme | Ayarlar, Dil, Tema |
| Query bar | Query, 1 match, {n} matches, No matches, This path is not valid, Close query | Sorgu, 1 eşleşme, {n} eşleşme, Eşleşme yok, Bu yol geçerli değil, Sorguyu kapat |
| Editing | Format input, Find and replace, Mask sensitive values, Edit value, Rename key, Add inside, Duplicate, Mask value, Copy value, Copy path, Delete | Girdiyi biçimlendir, Bul ve değiştir, Hassas değerleri maskele, Değeri düzenle, Anahtarı yeniden adlandır, İçine ekle, Çoğalt, Değeri maskele, Değeri kopyala, Yolu kopyala, Sil |
| Image converter | Target format, Quality, Max width, Original, Convert, Drop images here, Release to add, Choose files, Queued, Converting, Done, Not read, Download all, Add files, Cancel all | Hedef biçim, Kalite, En büyük genişlik, Orijinal, Dönüştür, Görselleri buraya bırak, Eklemek için bırak, Dosya seç, Kuyrukta, Dönüştürülüyor, Bitti, Okunamadı, Tümünü indir, Dosya ekle, Tümünü iptal et |
| Pinning | Pin this tool, Unpin this tool | Bu aracı sabitle, Sabitlemeyi kaldır |
| JWT | Token, Decoded, Paste a token here, Times, Issued, Valid from, Expires, Expired, Not yet valid, Active, No expiry, Signature not verified | Token, Çözülmüş, Token'ı buraya yapıştır, Zamanlar, Oluşturulma, Geçerlilik başlangıcı, Bitiş, Süresi dolmuş, Henüz geçerli değil, Geçerli, Bitiş tarihi yok, İmza doğrulanmadı |
| Base64 / URL | Encode, Decode, Swap, Paste text here, URL-safe Base64, Keep URL structure | Kodla, Çöz, Yer değiştir, Metni buraya yapıştır, URL uyumlu Base64, URL yapısını koru |
| JSON compare | Source, Target, Inputs, Show result, Swap sides, Aligned, List, Only differences, Rules, Ignore order, Keys A to Z, Match items by, Ignored fields, Structure only, Treat null as missing, No differences, {n} unchanged lines, Markdown report, Mask values, Sorted source, Sorted target, Add field, Ignore this field, {n} ignored, Ignore case, Ignore extra spaces, Number tolerance, Apply to source, Compare as it is, Patch applied | Kaynak, Hedef, Girdiler, Sonucu göster, Tarafları değiştir, Hizalı, Liste, Yalnız farklar, Kurallar, Sırayı yok say, Anahtarlar A'dan Z'ye, Eşleştirme alanı, Yok sayılan alanlar, Yalnız yapı, null'u eksik say, Fark yok, {n} değişmeyen satır, Markdown raporu, Değerleri maskele, Sıralı kaynak, Sıralı hedef, Alan ekle, Bu alanı yok say, {n} yok sayıldı, Büyük/küçük harfi yok say, Fazla boşlukları yok say, Sayı toleransı, Kaynağa uygula, Olduğu gibi karşılaştır, Patch uygulandı |
| Difference kinds | Added, Removed, Changed, Moved, Type changed | Eklendi, Silindi, Değişti, Taşındı, Tip değişti |
| Merge | Merge, Merged document, Take all from target, Reset, {n} of {m} from target, Not present, Copy merged document, Download merged document, Expand document, Collapse document, {n} lines removed, from target, See merged document, Back to differences, Choices reset | Birleştir, Birleştirilmiş belge, Tümünü hedeften al, Sıfırla, {n} / {m} hedeften, Yok, Birleştirilmiş belgeyi kopyala, Birleştirilmiş belgeyi indir, Belgeyi genişlet, Belgeyi daralt, {n} satır çıkarıldı, hedeften, Birleştirilmiş belgeyi gör, Farklara dön, Seçimler sıfırlandı |

## Motion

Motion is a requirement of this design, not an extra. It is soft, short and never tiring: it shows where something came from and where it went, so nothing snaps into place. A new screen or component is not finished until its motion is defined here and built.

**Stays still:** the text being typed, the code being read and the output as it updates, the panel divider while dragged (it follows the pointer 1:1), and theme colours (the switch itself is instant).

| Element | Motion | Duration | Curve |
|---|---|---|---|
| Hover (colour, background) | named properties only, never `transition: all` | `fast` 120ms | `ease` |
| Button press | shrinks to `press-scale` | `fast` 120ms | `ease-out` |
| Sidebar open / close | slides out to the left while the tool area widens with it; also from the keyboard | `panel` 260ms | `ease-drawer` |
| Selected tool in the sidebar | one highlight slides from the old item to the new | `slow` 220ms | `ease-drawer` |
| Segmented controls | the selected background slides and resizes | `slow` 220ms | `ease-drawer` |
| Opening a tool, first load | toolbar, work area and status bar fade in and rise `enter-rise`, `enter-stagger` apart; leaving is instant | `slow` 220ms | `ease-out` |
| Sidebar and phone top bar, first load | fade in | `slow` 220ms | `ease-out` |
| Toolbar buttons while the sidebar is closed | make room and fade in with the sidebar closing | `panel` 260ms | `ease-drawer` |
| Tool name | fades in when the tool changes | `slow` 220ms | `ease-out` |
| Command palette and scrim | fade, the palette also `scale(0.98 -> 1)`; closing is the reverse, faster | 160ms in, `fast` 120ms out | `ease-out` |
| Menus and popovers (select, view menu, settings) | opacity + `scale(0.96 -> 1)`, origin at the trigger | `base` 160ms | `ease-out` |
| Copy button | the copy icon turns into a check for 1.5s after a successful copy | `base` 160ms | `ease-out` |
| Tree caret | turns 90 degrees | `fast` 120ms | `ease-out` |
| File rows | enter one after another, `enter-stagger` apart (at most five steps) | `slow` 220ms | `ease-out` |
| Progress bar | the fill grows smoothly | 240ms | `ease-out` |
| Toast | slide 8px + fade; exits the way it entered | `slow` 220ms | `ease-out` |
| Error card | fade + 4px rise | `base` 160ms | `ease-out` |
| Unfolded lines in a comparison | fade in; the rows below are placed at once | `base` 160ms | `ease-out` |
| Jump to a difference | the result glides to it and its row is ringed in `accent-text`, the ring fading out | `slow` 220ms | `ease-out` |
| Swapping sides | both inputs and the result fade across | `base` 160ms | `ease-out` |
| Aligned and list view | the arriving view fades in; the segmented highlight slides | `slow` 220ms | `ease-out` |
| A side chosen in a merge | box, background and value colour change together; a line that joins the document fades in and the document glides to it | `base` 160ms | `ease-out` |
| Merged document expand / collapse | the difference list closes or opens and the document takes the room | `panel` 260ms | `ease-drawer` |
| Ignored field chip | fades and `scale(0.95 -> 1)` in, the reverse out | `base` 160ms in, `fast` 120ms out | `ease-out` |
| Compare inputs open / fold | the height changes and the result follows; not while the line is dragged | `panel` 260ms | `ease-drawer` |

**Rules:** transitions, not keyframes, for anything that can fire twice in a second. Move with `transform`, `translate`, `scale` and `opacity`; the only layout properties allowed to move are the sidebar's width (with the panel's margin beside it), the room for the toolbar's sidebar buttons, the height of the compare inputs, the width of the merge list, the size of a sliding highlight and a progress fill. Never `scale(0)`. UI stays under 300ms. Never delay input: focus and typing work while something is still arriving. Hover effects only under `@media (hover: hover) and (pointer: fine)`. With `prefers-reduced-motion: reduce`, keep the fades and drop sliding, rising and scaling.

## Editor (CodeMirror 6)

- One theme per mode built only from the tokens above; no third-party theme.
- Gutter: line numbers in `ink-muted`, current line number in `ink`. No fold markers on the input pane; fold markers (quiet carets) on the output pane.
- Current line: `surface-active-line`. Selection: `{colors.selection}`. Cursor: `ink`, 1.5px.
- Brackets: matching bracket gets an `accent-soft` background and a 1px `accent-text` ring.
- Error: wavy underline in `error`, 1px gutter marker; no red line background.
- Placeholder (empty input): `ink-muted`, `small`, not italic.
- Padding: 12px top and bottom, 16px left of the gutter. Line wrapping: the input pane wraps, so pasted single-line JSON is readable; the output pane does not wrap and scrolls horizontally with a thin scrollbar (minified output is the exception and wraps). For very large input neither pane wraps.
- Focus: the input is focused on load and after Clear, and a paste anywhere outside a form control goes into it. A focused editor pane gets a 1px `hairline-strong` border; the caret and active line show focus.
- Typing must never be blocked: formatting runs debounced (~150ms) and moves to a worker for very large input.

## Responsive Behavior

Desktop-first tool; mobile is supported, not optimised.

| Name | Width | Changes |
|---|---|---|
| Wide | >= 1280 | Default layout |
| Desktop | 1024-1279 | Sidebar stays, can be collapsed; toolbar unchanged |
| Tablet | 768-1023 | Panes stack: input on top, output below, 50/50 height |
| Mobile | < 768 | A top bar (`{sizes.mobile-bar}`, on `canvas`) holds the sidebar button, the tool name and search; the sidebar opens over the page as a drawer with the same contents; the panel keeps 8px at the sides and bottom; toolbar wraps; panes stacked; palette full-width with 16px margin, no keyboard hints; below 480px a long tool name wraps to two lines (13px) and is never cut off |

Touch: below 768px interactive targets are at least 40px.

- Buttons, selects, menu items and sidebar rows are 40px tall (icon buttons 40×40). Segmented controls are a 40px track with 36px segments that take the whole 40px.
- Pane headers and the query bar are 44px, tree rows 40px. The find panel's fields and buttons are 40px; the panel stops at 168px and scrolls, so the text being searched stays in view.
- Where the drawing stays small (tree caret, pin) only the touch area grows.
- The split handle is the exception: it is only dragged and keeps a 20px touch area (stacked panes leave a 12px band around its line), because a larger one swallows taps on the buttons beside it.
- Settings keeps the same button and popover, inside the drawer.
- Inside the code editor's text and gutter (fold carets) targets follow the line height.

## Accessibility

- Text contrast targets WCAG AA (4.5:1; 3:1 for large text). The focus ring and meaningful icons meet 3:1. Hairline borders are deliberately quiet and decorative, so no control may rely on its border alone to be understood. Verified on the design system page, not assumed.
- Visible focus: 2px ring in `accent-text` with 2px offset, on every interactive element, never removed. The one exception is the code editor panes, where focus is shown as described in Editor.
- Everything reachable and operable by keyboard; palette is the primary path to secondary features.
- Respect `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast`, and the user's system theme by default.
- State is never colour-only: errors also have text and a gutter marker; valid has the word "Geçerli".

## Do's and Don'ts

### Do
- Use one accent, one primary filled button per view.
- Use hairlines to separate; use shadow only for floating layers.
- Keep numbers tabular and labels in sentence case.
- Let the editor own the colour; keep chrome neutral.
- Add new tokens to this file before using them.
- Pair every new floating surface with its reduced-transparency fallback.
- Write every visible string in both languages and check the Turkish version fits.

### Don't
- Don't use all-caps labels, tracked eyebrows, numbered markers, middle-dot meta strings or arrow glyphs in labels.
- Don't use gradients, glows, illustrations or decorative blur.
- Don't apply one radius or one shadow to everything.
- Don't use the accent as text colour at body size, or for more than one filled button.
- Don't animate typing, updating output or the code being read.
- Don't let a surface appear, disappear or change selection in one frame; give it its motion from the table.
- Don't put a translucent surface on another translucent surface, and never make code areas translucent.
- Don't use a mono face outside the editor.
- Don't write copy in a cheerful voice: no exclamation marks, no emoji.
- Don't hardcode strings or mix languages on one screen.

## Iteration Guide

1. Work on one screen or component at a time and cite tokens by name (`{colors.primary}`, `{rounded.lg}`, `{typography.small}`).
2. Always specify theme (light or dark) and state (empty, valid, error, loading) in a prompt.
3. Check each result against Do's and Don'ts before moving on.
4. When a result needs a value this file lacks, update this file and re-run, instead of patching the output.
5. shadcn mapping: `canvas -> --background`, `surface -> --card/--popover`, `ink -> --foreground`, `primary -> --primary`, `surface-sunken -> --muted`, `ink-muted -> --muted-foreground`, `accent-soft -> --accent`, `hairline -> --border`, `accent-text -> --ring`, `error -> --destructive`. Everything else becomes a named variable registered in `@theme inline`.

## Known Gaps

- Accent hue and exact greys are a starting point; tune them on the first rendered screens, then freeze.
- Text and syntax colours were checked by calculation after the first component sheet; re-measure when any colour changes.
- Tree and table views are specified only at the chrome level.
- Loading skeletons are not designed yet.
- Template C is described but not yet designed on screen.
- This file has not been run through the `design.md` linter; dark tokens use a `dark-` prefix in the single `colors` map and the `sizes` and `motion` blocks are project extensions to the base format.
