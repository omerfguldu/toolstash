export const valueColour = (kind: string) =>
  ({
    k: "text-syntax-key",
    s: "text-syntax-string",
    n: "text-syntax-number",
    b: "text-syntax-boolean",
    z: "text-syntax-null",
  })[kind] ?? "text-ink";
