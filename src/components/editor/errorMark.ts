/** A wavy underline at the failing position and a dot in the gutter of its line. */
import { RangeSet, StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, gutter, GutterMarker } from "@codemirror/view";

export const setErrorRange = StateEffect.define<{ from: number; to: number } | null>();

const underline = Decoration.mark({ class: "cm-error-range" });

class Dot extends GutterMarker {
  override toDOM() {
    const dot = document.createElement("span");
    dot.className = "cm-error-dot";
    return dot;
  }
}
const dot = new Dot();

const errorRange = StateField.define<{ from: number; to: number } | null>({
  create: () => null,
  update(range, tr) {
    for (const effect of tr.effects) if (effect.is(setErrorRange)) return effect.value;
    if (!range || !tr.docChanged) return range;
    return { from: tr.changes.mapPos(range.from), to: tr.changes.mapPos(range.to) };
  },
  provide: (field) =>
    EditorView.decorations.from(field, (range) =>
      range && range.to > range.from
        ? Decoration.set(underline.range(range.from, range.to))
        : Decoration.none,
    ),
});

export const errorMark = [
  errorRange,
  gutter({
    class: "cm-error-gutter",
    markers: (view) => {
      const range = view.state.field(errorRange);
      if (!range) return RangeSet.empty;
      const line = view.state.doc.lineAt(Math.min(range.from, view.state.doc.length));
      return RangeSet.of(dot.range(line.from));
    },
  }),
];
