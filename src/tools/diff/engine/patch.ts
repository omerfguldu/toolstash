/**
 * JSON Patch (RFC 6902) that turns the source into the target. The operations run one after
 * another, so every array index is the one that holds at that step.
 */
import type { Pair, Rules } from "./match.ts";
import { writeValue } from "./write.ts";

export interface Operation {
  op: "add" | "remove" | "replace" | "move";
  path: string;
  from?: string;
  /** Compact JSON, spelled as in the target */
  value?: string;
}

const escape = (key: string) => key.replaceAll("~", "~0").replaceAll("/", "~1");

const repeatsKey = (pair: Pair) =>
  [pair.a!, pair.b!].some(
    (value) => new Set(value.kids!.map((kid) => kid.key)).size < value.kids!.length,
  );

export function makePatch(root: Pair, rules: Rules): Operation[] {
  const out: Operation[] = [];
  const replace = (path: string, pair: Pair) =>
    out.push({ op: "replace", path, value: writeValue(pair.b!) });

  function walk(pair: Pair, path: string) {
    const { a, b, kids, status } = pair;
    if (status === "ignored") return;
    if (!kids) {
      if (status === "changed") replace(path, pair);
      return;
    }

    if (a!.type === "object") {
      // A pointer cannot name one of two members with the same key
      if (repeatsKey(pair)) {
        if (status === "changed") replace(path, pair);
        return;
      }
      for (const kid of kids) {
        const at = `${path}/${escape((kid.a ?? kid.b)!.key!)}`;
        if (kid.status === "ignored") continue;
        if (kid.a && kid.b) walk(kid, at);
        // A lone null that counts as missing is no operation
        else if (kid.status === "added") {
          out.push({ op: "add", path: at, value: writeValue(kid.b!) });
        } else if (kid.status === "removed") out.push({ op: "remove", path: at });
      }
      return;
    }

    arrange(kids, path, b!.kids!.length);
  }

  function arrange(kids: Pair[], path: string, size: number) {
    const linked = kids.filter((kid) => kid.a && kid.b).sort((x, y) => x.aIndex - y.aIndex);
    // Inside the items first, while their positions are still the ones of the source
    for (const kid of linked) walk(kid, `${path}/${kid.aIndex}`);
    // From the end, so that the earlier positions do not shift
    kids
      .filter((kid) => !kid.b)
      .sort((x, y) => y.aIndex - x.aIndex)
      .forEach((kid) => out.push({ op: "remove", path: `${path}/${kid.aIndex}` }));

    const target = Array.from<Pair | undefined>({ length: size });
    for (const kid of kids) if (kid.b) target[kid.bIndex] = kid;
    if (rules.ignoreOrder) {
      for (const kid of target) {
        if (!kid!.a) out.push({ op: "add", path: `${path}/-`, value: writeValue(kid!.b!) });
      }
      return;
    }

    // Items that kept their order stay; the others go right behind the one before them
    const now = [...linked];
    let previous: Pair | undefined;
    for (const kid of target as Pair[]) {
      if (!kid.a) {
        const at = previous ? now.indexOf(previous) + 1 : 0;
        now.splice(at, 0, kid);
        out.push({ op: "add", path: `${path}/${at}`, value: writeValue(kid.b!) });
      } else if (kid.moved) {
        const from = now.indexOf(kid);
        now.splice(from, 1);
        const at = previous ? now.indexOf(previous) + 1 : 0;
        now.splice(at, 0, kid);
        if (at !== from) out.push({ op: "move", from: `${path}/${from}`, path: `${path}/${at}` });
      }
      previous = kid;
    }
  }

  walk(root, "");
  return out;
}
