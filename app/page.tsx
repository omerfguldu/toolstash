"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { Wordmark } from "@/components/Logo";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import {
  isSortMode,
  sortTools,
  toggleFavorite,
  type SortMode,
  type ToolUsage,
} from "@/lib/favorites";
import { toolLabel, tools, type Tool } from "@/lib/tools";
import { cn } from "@/lib/utils";
import { useLingui } from "@lingui/react";

const SORT_OPTIONS: { value: SortMode; key: string }[] = [
  { value: "default", key: "home.sort_default" },
  { value: "az", key: "home.sort_az" },
  { value: "za", key: "home.sort_za" },
  { value: "usage", key: "home.sort_usage" },
];

function toolDescription(i18n: { _: (id: string) => string }, tool: Tool) {
  const id = `tool.${tool.href.replace("/", "")}.desc`;
  const t = i18n._(id);
  return t && t !== id ? t : tool.description;
}

export default function Home() {
  const { i18n } = useLingui();
  const { locale } = useLanguage();
  const [favorites, setFavorites] = useLocalStorage<string[]>("fnstack-favorites", []);
  const [usage] = useLocalStorage<ToolUsage>("fnstack-tool-usage", {});
  const [storedMode, setMode] = useLocalStorage<SortMode>("fnstack-home-sort", "default");
  const mode = isSortMode(storedMode) ? storedMode : "default";
  const favs = Array.isArray(favorites) ? favorites : [];

  const ordered = useMemo(
    () =>
      sortTools(tools, {
        mode,
        favorites: favs,
        usage,
        label: (t) => toolLabel(i18n, t),
        locale,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, favorites, usage, locale, i18n],
  );

  return (
    <main className="flex flex-1 flex-col items-center px-6 py-16">
      <div className="w-full max-w-3xl lg:max-w-5xl xl:max-w-6xl 2xl:max-w-7xl">
        <h1 aria-label="Toolstash" className="text-2xl md:text-4xl lg:text-5xl">
          <Wordmark />
        </h1>
        <p className="mt-2 text-muted-foreground md:text-base lg:text-lg">
          {i18n._("home.subtitle")}
        </p>

        <div className="mt-8 flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-muted-foreground">
            {favs.length > 0
              ? `${i18n._("home.favorites")} · ${favs.length}`
              : i18n._("home.all_tools")}
          </span>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            {i18n._("home.sort_label")}
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as SortMode)}
              className="h-8 cursor-pointer rounded-lg border border-border bg-card px-2 text-sm text-foreground outline-none hover:border-primary/30 focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {i18n._(o.key)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {ordered.map((tool) => {
            const label = toolLabel(i18n, tool);
            const isFav = favs.includes(tool.href);
            const favLabel = `${i18n._(isFav ? "home.fav_remove" : "home.fav_add")}: ${label}`;

            return (
              <li key={tool.href} className="group relative">
                <Link
                  href={tool.href}
                  className="flex h-full items-center gap-3 rounded-xl border border-border bg-card p-4 pr-11 shadow-none transition-all duration-200 hover:-translate-y-1 hover:border-primary/30 hover:bg-accent hover:shadow-md hover:shadow-primary/5"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent text-sm font-bold text-accent-foreground">
                    {tool.badge}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{label}</span>
                    <span className="block text-xs text-muted-foreground">
                      {toolDescription(i18n, tool)}
                    </span>
                  </span>
                </Link>
                <button
                  type="button"
                  aria-label={favLabel}
                  title={favLabel}
                  aria-pressed={isFav}
                  onClick={() => setFavorites((prev) => toggleFavorite(Array.isArray(prev) ? prev : [], tool.href))}
                  className={cn(
                    "absolute right-2 top-2 flex size-7 cursor-pointer items-center justify-center rounded-md border-none bg-transparent transition-opacity hover:bg-(--fs-hover) focus-visible:opacity-100",
                    isFav ? "opacity-100" : "opacity-40 group-hover:opacity-100",
                  )}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill={isFav ? "var(--fs-star)" : "none"}
                    stroke={isFav ? "var(--fs-star)" : "currentColor"}
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z" />
                  </svg>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
