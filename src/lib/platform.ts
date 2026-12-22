const nav = typeof navigator === "undefined" ? "" : navigator.platform || navigator.userAgent;

export const isMac = /mac|iphone|ipad/i.test(nav);

/** ⌘ on macOS, Ctrl elsewhere */
export const modLabel = isMac ? "⌘" : "Ctrl";

export const hasMod = (e: {
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}) => (isMac ? e.metaKey : e.ctrlKey) && !e.shiftKey && !e.altKey;
