/** Find and replace inside an editor, labelled in the interface language */
import { search, searchKeymap } from "@codemirror/search";
import { EditorState } from "@codemirror/state";
import { keymap } from "@codemirror/view";

import type { Lang } from "../../lib/i18n";

export const find = [search({ top: true }), keymap.of(searchKeymap)];

// The keys are CodeMirror's own phrases
const PHRASES: Record<Lang, Record<string, string>> = {
  en: {
    next: "Next",
    previous: "Previous",
    all: "All",
    "match case": "Match case",
    regexp: "Regexp",
    "by word": "Whole word",
    replace: "Replace",
    "replace all": "Replace all",
    close: "Close",
  },
  tr: {
    Find: "Bul",
    Replace: "Değiştir",
    next: "Sonraki",
    previous: "Önceki",
    all: "Tümü",
    "match case": "Büyük küçük harf",
    regexp: "Düzenli ifade",
    "by word": "Tam sözcük",
    replace: "Değiştir",
    "replace all": "Tümünü değiştir",
    close: "Kapat",
    "current match": "geçerli eşleşme",
    "on line": "satır",
    "replaced match on line $": "$. satırdaki eşleşme değiştirildi",
    "replaced $ matches": "$ eşleşme değiştirildi",
    "Go to line": "Satıra git",
    go: "Git",
  },
};

export const phrases = (lang: Lang) => EditorState.phrases.of(PHRASES[lang]);
