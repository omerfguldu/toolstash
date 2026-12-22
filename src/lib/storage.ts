/** localStorage that never throws (private windows, blocked storage, bad JSON). */
export function load<T>(key: string, fallback: T, valid: (value: unknown) => boolean): T {
  try {
    const raw = localStorage.getItem(`toolstash.${key}`);
    if (raw === null) return fallback;
    const value: unknown = JSON.parse(raw);
    return valid(value) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(`toolstash.${key}`, JSON.stringify(value));
  } catch {
    // The choice then lasts until the page is closed
  }
}
