import { useState, type ReactNode } from "react";

import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { useIsMobile } from "@/hooks/use-mobile";
import { load, save } from "@/lib/storage";

type Layout = Record<string, number>;

interface Props {
  /** Where the split is remembered */
  splitKey: string;
  resizeLabel: string;
  input: ReactNode;
  output: ReactNode;
}

/** Screen template A: side by side, stacked on a phone */
export function TwoPane({ splitKey, resizeLabel, input, output }: Props) {
  const isMobile = useIsMobile();
  const [layout] = useState<Layout | undefined>(() =>
    load(splitKey, undefined, (v) => typeof v === "object" && v !== null),
  );
  const minSize = isMobile ? "120px" : "240px";

  return (
    <div className="min-h-0 flex-1 px-2 md:px-4">
      <ResizablePanelGroup
        orientation={isMobile ? "vertical" : "horizontal"}
        defaultLayout={layout}
        onLayoutChanged={(next) => {
          if (!isMobile) save(splitKey, next);
        }}
      >
        <ResizablePanel id="input" defaultSize="50%" minSize={minSize}>
          {input}
        </ResizablePanel>
        <ResizableHandle
          withHandle
          aria-label={resizeLabel}
          className="w-2 bg-transparent after:hidden aria-[orientation=horizontal]:h-2"
        />
        <ResizablePanel id="output" defaultSize="50%" minSize={minSize}>
          {output}
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
