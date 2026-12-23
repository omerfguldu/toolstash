import { SearchIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { ToolDefinition } from "@/tools/types";

import { usePreferences } from "./preferences";
import { SidebarToggle } from "./SidebarToggle";
import { shellStrings } from "./strings";

interface Props {
  tool: ToolDefinition;
  onSearch: () => void;
}

export function PhoneBar({ tool, onSearch }: Props) {
  const { lang } = usePreferences();

  return (
    <header className="appear flex h-13 shrink-0 items-center gap-1 px-2 md:hidden">
      <SidebarToggle place="phone" />
      {/* A long name wraps on a phone: Turkish labels are never cut off */}
      <h1
        key={tool.id}
        className="appear mr-auto min-w-0 pl-1 type-heading max-[480px]:text-[13px] max-[480px]:leading-tight"
      >
        {tool.name[lang]}
      </h1>
      <Button variant="ghost" size="icon" onClick={onSearch} aria-label={shellStrings[lang].search}>
        <SearchIcon />
      </Button>
    </header>
  );
}
