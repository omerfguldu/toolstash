import "@testing-library/jest-dom/vitest";

// jsdom has no layout engine and no ResizeObserver; the virtual lists only need it to exist.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
