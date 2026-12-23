import { cn } from "cn";
import { SearchIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import type { ToolDefinition } from "@/tools/types";

import { usePreferences } from "./preferences";
import { SidebarToggle } from "./SidebarToggle";
import { shellStrings } from "./strings";

interface Props {
  tool: ToolDefinition;
  onSearch: () => void;
}

/** The start of a toolbar: the tool's name, and the sidebar's two buttons while it is closed.
    On a phone the top bar holds all three. */
export function PanelLead({ tool, onSearch }: Props) {
  const { lang } = usePreferences();
  const { open } = useSidebar();
  // Focus rings are drawn inside, or the narrowing box would cut them off
  const inside = "focus-visible:-outline-offset-2";

  return (
    <>
      <div
        className={cn(
          "flex shrink-0 gap-1 overflow-hidden transition-[width,margin,opacity,visibility] duration-(--duration-panel) ease-drawer motion-reduce:transition-[opacity,visibility] max-md:hidden",
          open ? "invisible -mr-2 w-0 opacity-0" : "-ml-2 w-17 opacity-100",
        )}
      >
        <SidebarToggle place="toolbar" className={inside} />
        <Button
          variant="ghost"
          size="icon"
          className={inside}
          onClick={onSearch}
          aria-label={shellStrings[lang].search}
        >
          <SearchIcon />
        </Button>
      </div>
      <div
        className={cn(
          // With nothing beside the name but the actions on the right, the line has nothing to divide
          "mr-1 flex items-center gap-3 max-md:hidden has-[+.ml-auto]:*:[span]:hidden",
          open && "in-data-dense:@max-[899px]/toolbar:sr-only",
        )}
      >
        <h1 className="type-heading whitespace-nowrap">{tool.name[lang]}</h1>
        <span aria-hidden="true" className="h-4 w-px bg-hairline-strong" />
      </div>
    </>
  );
}
