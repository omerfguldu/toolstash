/** An array index, or the nth member with a key (documents may repeat keys) */
export type Segment = number | { key: string; nth: number };
export type Path = Segment[];

/** The path as a JSONPath, the way the query bar reads it */
export const jsonPath = (path: Path) =>
  path.reduce<string>((out, segment) => {
    if (typeof segment === "number") return `${out}[${segment}]`;
    const { key } = segment;
    return /^[A-Za-z_$][\w$]*$/.test(key)
      ? `${out}.${key}`
      : `${out}['${key.replace(/['\\]/g, "\\$&")}']`;
  }, "$");
