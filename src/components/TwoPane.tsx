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
    <div className="min-h-0 flex-1">
      <ResizablePanelGroup
        orientation={isMobile ? "vertical" : "horizontal"}
        // A mouse grabs 8px around the line, a finger 20px: more would swallow taps beside it
        resizeTargetMinimumSize={{ fine: 8, coarse: 20 }}
        defaultLayout={layout}
        onLayoutChanged={(next) => {
          if (!isMobile) save(splitKey, next);
        }}
      >
        <ResizablePanel id="input" defaultSize="50%" minSize={minSize}>
          {input}
        </ResizablePanel>
        <ResizableHandle
          aria-label={resizeLabel}
          // Stacked, the line sits in a 12px band, clear of the buttons in the pane header below
          className="transition-colors duration-[120ms] after:w-2 hover:bg-hairline-strong aria-[orientation=horizontal]:h-3 aria-[orientation=horizontal]:bg-transparent aria-[orientation=horizontal]:before:absolute aria-[orientation=horizontal]:before:inset-x-0 aria-[orientation=horizontal]:before:h-px aria-[orientation=horizontal]:before:bg-hairline aria-[orientation=horizontal]:after:h-2"
        />
        <ResizablePanel id="output" defaultSize="50%" minSize={minSize}>
          {output}
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
