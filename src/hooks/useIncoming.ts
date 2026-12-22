import { useEffect, useRef } from "react";

interface Handlers {
  onFiles: (files: File[]) => void;
  /** Text pasted outside any field. Leave out in a tool that only takes files */
  onText?: (text: string) => void;
  /** True while files are held over the page */
  onDrag?: (over: boolean) => void;
}

/**
 * Anything pasted outside a field, or a file dropped anywhere, goes to the tool on screen.
 * Left alone, the browser would open a dropped file and the page, with its content, would be gone.
 */
export function useIncoming(active: boolean, handlers: Handlers) {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });

  useEffect(() => {
    if (!active) return;

    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as Element;
      const field = target.closest?.('input, textarea, select, [contenteditable="true"]');
      // The output editor is read-only, so a paste there belongs to the tool too
      if (field && !field.closest('[data-pane="output"] .cm-editor')) return;
      const files = [...(event.clipboardData?.files ?? [])];
      const text = event.clipboardData?.getData("text");
      if (files.length) latest.current.onFiles(files);
      else if (text && latest.current.onText) latest.current.onText(text);
      else return;
      event.preventDefault();
    };

    // Capture phase, so an editor under the pointer never handles a file on its own
    const onDrag = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      if (event.type === "dragleave") {
        // No element is entered next only when the files leave the window
        if (!event.relatedTarget) latest.current.onDrag?.(false);
        return;
      }
      latest.current.onDrag?.(event.type === "dragover");
      if (event.type !== "drop") return;
      event.stopPropagation();
      const files = [...event.dataTransfer.files];
      if (files.length) latest.current.onFiles(files);
    };

    document.addEventListener("paste", onPaste);
    document.addEventListener("dragover", onDrag, true);
    document.addEventListener("drop", onDrag, true);
    document.addEventListener("dragleave", onDrag, true);
    return () => {
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("dragover", onDrag, true);
      document.removeEventListener("drop", onDrag, true);
      document.removeEventListener("dragleave", onDrag, true);
    };
  }, [active]);
}
