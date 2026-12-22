import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type { Lang } from "@/lib/i18n";
import { load, save } from "@/lib/storage";

export type Theme = "light" | "dark" | "system";

interface Preferences {
  lang: Lang;
  setLang: (lang: Lang) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  pinned: string[];
  togglePin: (toolId: string) => void;
}

const Context = createContext<Preferences | null>(null);

const browserLang = (): Lang => (navigator.language.toLowerCase().startsWith("tr") ? "tr" : "en");

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() =>
    load("lang", browserLang(), (v) => v === "en" || v === "tr"),
  );
  const [theme, setThemeState] = useState<Theme>(() =>
    load("theme", "system", (v) => v === "light" || v === "dark" || v === "system"),
  );
  const [pinned, setPinned] = useState<string[]>(() => load("pinned", [], Array.isArray));

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const root = document.documentElement;
      root.classList.add("theme-switching");
      root.classList.toggle("dark", theme === "dark" || (theme === "system" && query.matches));
      requestAnimationFrame(() => root.classList.remove("theme-switching"));
    };
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [theme]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    save("lang", next);
  }, []);
  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    save("theme", next);
  }, []);
  const togglePin = useCallback((toolId: string) => {
    setPinned((current) => {
      const next = current.includes(toolId)
        ? current.filter((id) => id !== toolId)
        : [...current, toolId];
      save("pinned", next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ lang, setLang, theme, setTheme, pinned, togglePin }),
    [lang, setLang, theme, setTheme, pinned, togglePin],
  );
  return <Context value={value}>{children}</Context>;
}

export function usePreferences() {
  const value = use(Context);
  if (!value) throw new Error("usePreferences needs a PreferencesProvider");
  return value;
}
