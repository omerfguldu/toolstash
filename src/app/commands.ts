/** Lets a tool add its own commands to the palette while it is mounted. */
import type { LucideIcon } from "lucide-react";
import { useEffect, useRef } from "react";

export interface Command {
  id: string;
  group: "view" | "transform" | "actions";
  label: string;
  /** Extra words to search by, such as the label in the other language */
  keywords: string[];
  icon: LucideIcon;
  /** Marks the current choice */
  checked?: boolean;
  run: () => void;
}

const sources = new Map<string, () => Command[]>();

export function useToolCommands(toolId: string, source: () => Command[]) {
  const latest = useRef(source);
  useEffect(() => {
    latest.current = source;
  });
  useEffect(() => {
    sources.set(toolId, () => latest.current());
    return () => {
      sources.delete(toolId);
    };
  }, [toolId]);
}

export const commandsFor = (toolId: string) => sources.get(toolId)?.() ?? [];
