import type { Tool } from "./tools";

export type ToolUsage = Record<string, number>;
export type SortMode = "default" | "az" | "za" | "usage";

export const SORT_MODES: SortMode[] = ["default", "az", "za", "usage"];
export const isSortMode = (v: unknown): v is SortMode => SORT_MODES.includes(v as SortMode);

export function incrementUsage(usage: ToolUsage, href: string): ToolUsage {
  return { ...usage, [href]: (usage[href] ?? 0) + 1 };
}

/** Adds the tool to the favorites, or removes it when it is already there. Never mutates the input. */
export function toggleFavorite(favorites: string[], href: string): string[] {
  return favorites.includes(href) ? favorites.filter((h) => h !== href) : [...favorites, href];
}

/**
 * Orders tools for the home page: favorites first, then the rest; inside each of the two blocks
 * tools follow the chosen mode ("default" keeps the registry order, "usage" puts the most visited first).
 */
export function sortTools(
  tools: Tool[],
  opts: {
    mode: SortMode;
    favorites: string[];
    usage: ToolUsage;
    label: (tool: Tool) => string;
    locale?: string;
  },
): Tool[] {
  const { mode, favorites, usage, label, locale = "tr" } = opts;
  const byName = (a: Tool, b: Tool) => label(a).localeCompare(label(b), locale);
  const compare: (a: Tool, b: Tool) => number =
    mode === "az"
      ? byName
      : mode === "za"
        ? (a, b) => byName(b, a)
        : mode === "usage"
          ? (a, b) => (usage[b.href] ?? 0) - (usage[a.href] ?? 0)
          : () => 0;
  const isFav = (t: Tool) => favorites.includes(t.href);
  // Array.prototype.sort is stable, so ties (and the whole "default" mode) keep the registry order.
  return [...tools].sort((a, b) => Number(isFav(b)) - Number(isFav(a)) || compare(a, b));
}
