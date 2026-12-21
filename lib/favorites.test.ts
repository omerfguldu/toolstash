import { describe, expect, it } from "vitest";
import { incrementUsage, sortTools, toggleFavorite } from "./favorites";
import { tools } from "./tools";

describe("incrementUsage", () => {
  it("starts a new counter at 1", () => {
    expect(incrementUsage({}, "/json-formatter")).toEqual({ "/json-formatter": 1 });
  });

  it("increments an existing counter without mutating the input", () => {
    const original = { "/json-formatter": 2 };
    expect(incrementUsage(original, "/json-formatter")).toEqual({ "/json-formatter": 3 });
    expect(original).toEqual({ "/json-formatter": 2 });
  });
});

describe("toggleFavorite", () => {
  it("adds, then removes, without mutating", () => {
    const start = ["/a"];
    const added = toggleFavorite(start, "/b");
    expect(added).toEqual(["/a", "/b"]);
    expect(start).toEqual(["/a"]);
    expect(toggleFavorite(added, "/a")).toEqual(["/b"]);
  });
});

describe("sortTools", () => {
  const label = (t: { label: string }) => t.label;
  const base = { favorites: [] as string[], usage: {}, label };
  const hrefs = (list: { href: string }[]) => list.map((t) => t.href);

  it("keeps the registry order by default", () => {
    expect(hrefs(sortTools(tools, { ...base, mode: "default" }))).toEqual(hrefs(tools));
  });

  it("sorts by name in both directions", () => {
    const az = sortTools(tools, { ...base, mode: "az" }).map(label);
    expect(az).toEqual([...az].sort((a, b) => a.localeCompare(b, "tr")));
    expect(sortTools(tools, { ...base, mode: "za" }).map(label)).toEqual([...az].reverse());
  });

  it("sorts by usage, most visited first, ties in registry order", () => {
    const usage = { "/converters": 10, "/generators": 3 };
    const r = hrefs(sortTools(tools, { ...base, usage, mode: "usage" }));
    expect(r.slice(0, 2)).toEqual(["/converters", "/generators"]);
    expect(r.slice(2)).toEqual(hrefs(tools).filter((h) => !r.slice(0, 2).includes(h)));
  });

  it("always lists favorites first, ordered by the chosen mode, and does not mutate", () => {
    const favorites = ["/generators", "/converters"];
    const before = hrefs(tools);
    const r = hrefs(sortTools(tools, { ...base, favorites, mode: "default" }));
    expect(r.slice(0, 2)).toEqual(["/converters", "/generators"]);
    expect(hrefs(tools)).toEqual(before);
    const za = sortTools(tools, { ...base, favorites, mode: "za" }).map(label);
    expect(za.slice(0, 2)).toEqual(["Üreticiler", "Dönüştürücü"]);
  });
});
