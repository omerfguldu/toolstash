"use client";

import {
  DiffEditor,
  loader,
  type DiffOnMount,
  type Monaco,
  type MonacoDiffEditor,
} from "@monaco-editor/react";
import * as monacoEditor from "monaco-editor";
import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";

// Bundle Monaco locally to ensure client-side self-reliance
loader.config({ monaco: monacoEditor });

if (typeof window !== "undefined") {
  window.MonacoEnvironment = {
    getWorker(_moduleId: string, label: string) {
      if (label === "json") {
        return new Worker(
          new URL(
            "monaco-editor/esm/vs/language/json/json.worker",
            import.meta.url,
          ),
        );
      }
      return new Worker(
        new URL("monaco-editor/esm/vs/editor/editor.worker", import.meta.url),
      );
    },
  };
}

export interface CodeDiffEditorProps {
  original: string;
  modified: string;
  onOriginalChange?: (value: string) => void;
  onModifiedChange?: (value: string) => void;
  language?: string;
  renderSideBySide?: boolean;
  readOnly?: boolean;
  originalEditable?: boolean;
  height?: string;
  onMount?: (editor: MonacoDiffEditor, monaco: Monaco) => void;
  onDiffUpdate?: (result: { identical: boolean; changesCount: number }) => void;
}

export function CodeDiffEditor({
  original,
  modified,
  onOriginalChange,
  onModifiedChange,
  language = "json",
  renderSideBySide = true,
  readOnly = false,
  originalEditable = true,
  height = "520px",
  onMount,
  onDiffUpdate,
}: CodeDiffEditorProps) {
  const { resolvedTheme } = useTheme();
  const editorRef = useRef<MonacoDiffEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);

  const handleMount: DiffOnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    const originalEditor = editor.getOriginalEditor();
    const modifiedEditor = editor.getModifiedEditor();

    originalEditor.onDidChangeModelContent(() => {
      onOriginalChange?.(originalEditor.getValue());
    });

    modifiedEditor.onDidChangeModelContent(() => {
      onModifiedChange?.(modifiedEditor.getValue());
    });

    // Listen to diff computation updates
    editor.onDidUpdateDiff(() => {
      const lineChanges = editor.getLineChanges();
      const changesCount = lineChanges ? lineChanges.length : 0;
      const identical = changesCount === 0 && originalEditor.getValue() === modifiedEditor.getValue();
      onDiffUpdate?.({ identical, changesCount });
    });

    onMount?.(editor, monaco);
  };

  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.updateOptions({
        renderSideBySide,
        readOnly,
        originalEditable: !readOnly && originalEditable,
      });
    }
  }, [renderSideBySide, readOnly, originalEditable]);

  return (
    <DiffEditor
      height={height}
      original={original}
      modified={modified}
      language={language}
      theme={resolvedTheme === "light" ? "light" : "vs-dark"}
      onMount={handleMount}
      keepCurrentOriginalModel={true}
      keepCurrentModifiedModel={true}
      loading={
        <div className="size-full animate-pulse bg-muted" aria-hidden="true" />
      }
      options={{
        readOnly,
        originalEditable: !readOnly && originalEditable,
        renderSideBySide,
        minimap: { enabled: false },
        wordWrap: "on",
        fontSize: 13,
        lineHeight: 1.6,
        fontFamily: "var(--font-mono)",
        scrollBeyondLastLine: false,
        automaticLayout: true,
        diffAlgorithm: "advanced",
        ignoreTrimWhitespace: false,
        renderIndicators: true,
        folding: true,
        showFoldingControls: "always",
      }}
    />
  );
}
